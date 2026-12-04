import type {DatabaseSync} from 'node:sqlite';import {randomUUID,createHash} from 'node:crypto';
import {InputError,textField} from './store.ts';import type {DocumentRecord} from './documents.ts';import type {ClinicalSource,ClinicalFinding,ClinicalSummary} from '../shared/clinical-history.ts';
export function clinicalStore(db:DatabaseSync,owner:string,getDocument:(id:string)=>DocumentRecord){
 db.exec('CREATE TABLE IF NOT EXISTS clinical_sources(owner TEXT NOT NULL,subject TEXT NOT NULL,id TEXT NOT NULL,file_id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,subject,file_id)); CREATE TABLE IF NOT EXISTS clinical_summaries(owner TEXT NOT NULL,subject TEXT NOT NULL,fingerprint TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,subject))');
 const list=(subject:string):ClinicalSource[]=>db.prepare('SELECT payload FROM clinical_sources WHERE owner=? AND subject=? ORDER BY rowid DESC').all(owner,subject).map(r=>JSON.parse(String(r.payload)));
 const sources=(subject:string)=>list(subject).filter(r=>r.authorized&&r.text.trim());
 const fingerprint=(rows:ClinicalSource[])=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');
 const api = {list,sources,
 add(subject:string,input:{fileId:string;text:string;date:string;authorized:boolean}):ClinicalSource{
  const doc=getDocument(textField(input?.fileId,'Archivo',128));
  if(!['application/pdf','text/plain','image/png','image/jpeg','image/webp'].includes(doc.mimeType))throw new InputError('Selecciona PDF, TXT o una imagen.');
  if(typeof input.text!=='string'||input.text.length>80000||typeof input.authorized!=='boolean'||(input.authorized&&!input.text.trim()))throw new InputError('Revisa el texto antes de autorizarlo para el resumen.');
  if(typeof input.date!=='string')throw new InputError('Fecha de documento inválida.');
  if(input.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||!Number.isFinite(Date.parse(input.date))||new Date(input.date).toISOString().slice(0,10)!==input.date))throw new InputError('Fecha de documento inválida.');
  const existing=list(subject).find(r=>r.fileId===doc.id);if(existing){if(existing.text!==input.text.trim()||existing.date!==input.date)throw new InputError('El archivo ya tiene una historia asociada.');return existing;}
  if(list(subject).length>=100)throw new InputError('Máximo 100 historias por persona.');
  const row:ClinicalSource={id:randomUUID(),fileId:doc.id,name:doc.name,mimeType:doc.mimeType,text:input.text.trim(),date:input.date,authorized:input.authorized,createdAt:new Date().toISOString()};
  db.prepare('INSERT INTO clinical_sources VALUES(?,?,?,?,?)').run(owner,subject,row.id,doc.id,JSON.stringify(row));return row;
 },
 authorize(subject:string,id:string,authorized:boolean){if(typeof authorized!=='boolean')throw new InputError('Autorización inválida.');const row=list(subject).find(r=>r.id===id);if(!row)throw new InputError('Historia no encontrada.');if(authorized&&!row.text)throw new InputError('El archivo no tiene texto revisado.');db.prepare('UPDATE clinical_sources SET payload=? WHERE owner=? AND subject=? AND id=?').run(JSON.stringify({...row,authorized}),owner,subject,id);},
 summary(subject:string):ClinicalSummary|null{const row=db.prepare('SELECT fingerprint,payload FROM clinical_summaries WHERE owner=? AND subject=?').get(owner,subject);return row?.fingerprint===fingerprint(sources(subject))?JSON.parse(String(row.payload)):null;},
 saveSummary(subject:string,items:ClinicalFinding[],snapshot:ClinicalSource[]){if(fingerprint(snapshot)!==fingerprint(sources(subject)))throw new InputError('Las fuentes autorizadas cambiaron. Genera el resumen nuevamente.');const summary:ClinicalSummary={items,createdAt:new Date().toISOString(),sourceIds:snapshot.map(r=>r.id)};db.prepare('INSERT INTO clinical_summaries VALUES(?,?,?,?) ON CONFLICT(owner,subject) DO UPDATE SET fingerprint=excluded.fingerprint,payload=excluded.payload').run(owner,subject,fingerprint(snapshot),JSON.stringify(summary));return summary;}
 };
 return {...api,importFile(subject:string,input:{text:string;date:string;authorized:boolean},upload:()=>DocumentRecord){db.exec('SAVEPOINT clinical_import');try{const doc=upload();const row=api.add(subject,{...input,fileId:doc.id});db.exec('RELEASE clinical_import');return row;}catch(error){db.exec('ROLLBACK TO clinical_import; RELEASE clinical_import');throw error;}}};
}
