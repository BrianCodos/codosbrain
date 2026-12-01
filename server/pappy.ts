import type { DatabaseSync } from 'node:sqlite';
import { InputError, textField } from './store.ts';

type Data = Record<string, any>;
export interface PappyRecord { path: string; id: string; data: Data; version: number; archived: boolean }
export interface PappyOperation { path: string; data?: Data; version: number; action: 'set' | 'archive' | 'restore' }
const kinds = 'days|appointments|agreements|documents|reminders|meals|recipes|exams|contacts';
const segment = '[A-Za-z0-9_-]{1,128}';
function validPath(path: unknown, collection = false): string {
  const pattern = collection ? `^(users|children|children/${segment}/(${kinds}))$` : `^(users/${segment}|children/${segment}(/(${kinds})/${segment})?)$`;
  if (typeof path !== 'string' || !new RegExp(pattern).test(path)) throw new InputError('Ruta Pappy inválida.');
  return path;
}
function date(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) throw new InputError('Fecha inválida.');
}
function validateFiles(data: unknown, key = '', depth = 0): void {
  if (depth > 8) throw new InputError('Datos demasiado anidados.');
  if (Array.isArray(data)) { if (data.length > 1000) throw new InputError('Lista demasiado larga.'); data.forEach(v => validateFiles(v, key, depth + 1)); return; }
  if (data && typeof data === 'object') { for (const [k,v] of Object.entries(data)) { if (['__proto__','prototype','constructor'].includes(k)) throw new InputError('Campo inválido.'); validateFiles(v,k,depth+1); } return; }
  if (typeof data === 'number' && !Number.isFinite(data)) throw new InputError('Número inválido.');
  if (typeof data !== 'string') return;
  if (/url/i.test(key) && data && !/^data:(image\/(png|jpeg|webp|gif)|application\/pdf);base64,[A-Za-z0-9+/]+=*$/.test(data)) throw new InputError('Archivo: solo imágenes o PDF locales.');
  if (/url/i.test(key) && data && Buffer.byteLength(data.split(',')[1]??'','base64')>800*1024) throw new InputError('Archivo: el máximo es 800 KB.');
  if (/^photo/i.test(key) && data && !data.startsWith('data:image/')) throw new InputError('La foto debe ser una imagen local.');
  if (data.length > (/url/i.test(key) ? 1_400_000 : 20_000)) throw new InputError('Campo o archivo demasiado grande.');
  if (['date','dueDate','endDate','birthDate'].includes(key) && data) date(data);
  if (key === 'time' && data && !/^([01]\d|2[0-3]):[0-5]\d$/.test(data)) throw new InputError('Hora inválida.');
}
export function pappyStore(db: DatabaseSync, owner: string) {
  db.exec(`CREATE TABLE IF NOT EXISTS pappy_records(owner TEXT NOT NULL,path TEXT NOT NULL,payload TEXT NOT NULL,version INTEGER NOT NULL,archived INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(owner,path));
    CREATE TABLE IF NOT EXISTS pappy_writes(owner TEXT NOT NULL,key TEXT NOT NULL,original TEXT NOT NULL,result TEXT NOT NULL,PRIMARY KEY(owner,key));
    CREATE TABLE IF NOT EXISTS pappy_history(owner TEXT NOT NULL,path TEXT NOT NULL,version INTEGER NOT NULL,payload TEXT NOT NULL,archived INTEGER NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(owner,path,version));`);
  const row = (r: any): PappyRecord => ({ path: r.path, id: r.path.split('/').at(-1), data: JSON.parse(r.payload), version: Number(r.version), archived: !!r.archived });
  const get = (path: string): PappyRecord | undefined => { const r = db.prepare('SELECT * FROM pappy_records WHERE owner=? AND path=?').get(owner,path); return r ? row(r) : undefined; };
  function validate(path: string, data: Data, previous?: PappyRecord) {
    validateFiles(data);
    const parts = path.split('/'), kind = parts.length === 2 ? parts[0] : parts[2];
    if (kind === 'users') { textField(data.displayName, 'Nombre'); if (data.uid !== parts[1]) throw new InputError('Identidad inválida.'); }
    if (kind === 'children') {
      textField(data.name,'Nombre');
      if (!Array.isArray(data.parentIds) || data.parentIds.length < 1 || data.parentIds.length > 8 || new Set(data.parentIds).size !== data.parentIds.length || data.parentIds.some((id: any) => typeof id !== 'string' || !get('users/'+id))) throw new InputError('Responsables inválidos.');
    }
    if (parts.length === 4) {
      const child = get(`children/${parts[1]}`);
      if (!child || child.archived) throw new InputError('Perfil no encontrado.');
      const parents: string[] = child.data.parentIds;
      for (const k of ['assignedTo','responsibleId','responsibleParentId','createdBy','uploadedBy','proposedBy']) if (data[k] && !parents.includes(data[k]) && (!previous || previous.data[k] !== data[k])) throw new InputError('Responsable ajeno al perfil.');
      for (const k of ['acceptedBy','deletionRequestedBy']) if (data[k] && (!Array.isArray(data[k]) || data[k].some((id: any) => !parents.includes(id)) || new Set(data[k]).size !== data[k].length)) throw new InputError('Responsables de acuerdo inválidos.');
      if (['appointments','agreements','documents','reminders','recipes','exams'].includes(kind)) textField(data.title, 'Título');
      if (kind === 'contacts') textField(data.name, 'Nombre');
      if (['days','appointments','meals','exams'].includes(kind)) date(data.date);
      if (kind === 'days' && parts[3] !== data.date) throw new InputError('Fecha y día no coinciden.');
      if (kind === 'reminders') date(data.dueDate);
      if (['reminders','exams'].includes(kind) && !['pending','completed'].includes(data.status)) throw new InputError('Estado inválido.');
      if (['meals','recipes'].includes(kind) && !['desayuno','almuerzo','cena','snack'].includes(data.type)) throw new InputError('Tipo de comida inválido.');
      if (kind === 'meals') textField(data.description,'Descripción',4000);
      if (kind === 'recipes' && (!Array.isArray(data.ingredients) || !data.ingredients.length || data.ingredients.some((v: any) => typeof v !== 'string' || !v.trim()))) throw new InputError('Ingredientes obligatorios.');
      if (kind === 'documents' && !data.url) throw new InputError('Archivo obligatorio.');
      if (data.recipeId && !get(`children/${parts[1]}/recipes/${data.recipeId}`)) throw new InputError('Receta ajena al perfil.');
      if (data.appointmentId && !get(`children/${parts[1]}/appointments/${data.appointmentId}`)) throw new InputError('Cita ajena al perfil.');
      if (kind === 'agreements') {
        textField(data.content,'Contenido',20000);
        if (!['pending','accepted'].includes(data.status)) throw new InputError('Estado inválido.');
        if (data.status === 'accepted' && (parents.length < 2 || !parents.every(id => data.acceptedBy?.includes(id)))) throw new InputError('Falta la aceptación de los responsables.');
        if (previous?.data.status === 'accepted' && ['title','content','proposedBy','status','acceptedBy'].some(k => JSON.stringify(data[k]) !== JSON.stringify(previous.data[k]))) throw new InputError('El acuerdo aceptado no puede modificarse; agrega un anexo.');
      }
    }
  }
  return {
    agentRecords(): PappyRecord[] { return db.prepare('SELECT * FROM pappy_records WHERE owner=?').all(owner).map(row); },
    remove(path:string,version:number) {
      validPath(path);const current=get(path);if(!current||current.version!==version)throw new InputError('El registro cambió o no existe.');
      const parts=path.split('/'),id=parts.at(-1)!;
      const rows=db.prepare('SELECT * FROM pappy_records WHERE owner=?').all(owner).map(row);
      const references=(value:any,key=''):boolean=>Array.isArray(value)?value.some(v=>references(v,key)):value&&typeof value==='object'?Object.entries(value).some(([k,v])=>references(v,k)):/(Id|Ids|By|To)$/.test(key)&&value===id;
      if(rows.some(r=>r.path!==path&&(r.path.startsWith(path+'/')||references(r.data))))throw new InputError('Hay registros vinculados al perfil o registro. Indica cómo gestionarlos primero.');
      db.prepare('DELETE FROM pappy_records WHERE owner=? AND path=?').run(owner,path);return {id,path,deleted:true};
    },
    list(collection: string): PappyRecord[] {
      validPath(collection,true);
      return db.prepare('SELECT * FROM pappy_records WHERE owner=? AND archived=0 AND path LIKE ?').all(owner,collection+'/%').map(row).filter(r => r.path.startsWith(collection+'/') && r.path.split('/').length === collection.split('/').length + 1);
    },
    get(path: string) { return get(validPath(path)); },
    archived(childId: string): PappyRecord[] {
      validPath('children/'+childId);
      return db.prepare('SELECT * FROM pappy_records WHERE owner=? AND archived=1 AND path LIKE ?').all(owner,`children/${childId}/%`).map(row).filter(r => r.path.startsWith(`children/${childId}/`));
    },
    write(input: { idempotencyKey: string; operations: PappyOperation[] }) {
      const key = textField(input?.idempotencyKey,'Clave',128);
      if (!Array.isArray(input.operations) || input.operations.length < 1 || input.operations.length > 750) throw new InputError('Lote inválido (1–750 registros).');
      const original = JSON.stringify(input.operations);
      db.exec('SAVEPOINT pappy_write');
      try {
        const duplicate = db.prepare('SELECT original,result FROM pappy_writes WHERE owner=? AND key=?').get(owner,key);
        if (duplicate) { if (duplicate.original !== original) throw new InputError('Clave ya utilizada con otro contenido.'); db.exec('RELEASE pappy_write'); return JSON.parse(duplicate.result as string) as PappyRecord[]; }
        const results: PappyRecord[] = [];
        for (const op of input.operations) {
          const path = validPath(op.path), previous = get(path);
          if (!Number.isInteger(op.version) || op.version !== (previous?.version ?? 0)) throw new InputError('El registro cambió; actualiza antes de guardar.');
          if (!['set','archive','restore'].includes(op.action)) throw new InputError('Operación inválida.');
          if (op.action !== 'set' && (!previous || path.split('/').length !== 4)) throw new InputError('Registro no encontrado o archivo no permitido.');
          if (op.action === 'set' && (!op.data || typeof op.data !== 'object' || Array.isArray(op.data) || previous?.archived)) throw new InputError('Datos inválidos o registro archivado.');
          const data = op.action === 'set' ? { ...previous?.data,...op.data } : previous!.data;
          if (op.action === 'set' || op.action === 'restore') validate(path,data,previous);
          const priorVersion=previous?.version??Number(db.prepare('SELECT MAX(version) AS version FROM pappy_history WHERE owner=? AND path=?').get(owner,path)?.version??0);
          const archived = op.action === 'archive', version = priorVersion+1;
          db.prepare('INSERT INTO pappy_records VALUES(?,?,?,?,?) ON CONFLICT(owner,path) DO UPDATE SET payload=excluded.payload,version=excluded.version,archived=excluded.archived').run(owner,path,JSON.stringify(data),version,Number(archived));
          db.prepare('INSERT INTO pappy_history VALUES(?,?,?,?,?,?)').run(owner,path,version,JSON.stringify(data),Number(archived),new Date().toISOString());
          results.push({ path,id:path.split('/').at(-1)!,data,version,archived });
        }
        db.prepare('INSERT INTO pappy_writes VALUES(?,?,?,?)').run(owner,key,original,JSON.stringify(results));
        db.exec('RELEASE pappy_write'); return results;
      } catch (error) { db.exec('ROLLBACK TO pappy_write; RELEASE pappy_write'); throw error; }
    },
  };
}
