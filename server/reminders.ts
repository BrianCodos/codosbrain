import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { InputError, textField } from './store.ts';
import { isEventKind, type EventKind } from '../shared/event-types.ts';

export interface EventInput { title: string; notes: string; location: string; start: string; end: string; allDay: boolean; kind?: EventKind }
export interface Reminder extends EventInput { managedBy?:'subscriptions'; recordId?:string; amountMinor?:string; currency?:string; id: string; source: 'local' | 'google'; version: number; archived: boolean; createdAt: string; updatedAt: string; calendarName?: string }
export function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export function eventInstant(value: unknown, allDay: boolean): string {
  if (typeof value !== 'string' || !validDate(value.slice(0, 10))) throw new InputError('Fecha inválida.');
  if (allDay) { if (!validDate(value)) throw new InputError('Fecha de día completo inválida.'); return value; }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value)) || Number(value.slice(11,13)) > 23 || Number(value.slice(14,16)) > 59 || Number(value.slice(17,19)) > 59) throw new InputError('Fecha y hora inválidas; incluye zona horaria.');
  return new Date(value).toISOString();
}
function optional(value: unknown, label: string, max: number): string {
  if (value === undefined || value === '') return '';
  return textField(value, label, max);
}
function validate(input: EventInput): EventInput {
  if (typeof input?.allDay !== 'boolean') throw new InputError('Indica si dura todo el día.');
  if (input.kind !== undefined && !isEventKind(input.kind)) throw new InputError('Tipo de evento inválido.');
  const start = eventInstant(input.start, input.allDay), end = eventInstant(input.end, input.allDay);
  if (end <= start) throw new InputError('El fin debe ser posterior al inicio.');
  return { title: textField(input.title, 'Título'), notes: optional(input.notes, 'Notas', 4000), location: optional(input.location, 'Lugar', 300), start, end, allDay: input.allDay, kind: input.kind ?? 'event' };
}
export function remindersStore(db: DatabaseSync, owner: string) {
  db.exec('CREATE TABLE IF NOT EXISTS reminders (owner TEXT NOT NULL, id TEXT NOT NULL, key TEXT NOT NULL, original TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(owner,id), UNIQUE(owner,key))');
  return {
    list(): Reminder[] { return db.prepare('SELECT payload FROM reminders WHERE owner=?').all(owner).map(r => { const row = JSON.parse(r.payload as string); return { ...row, kind: row.kind ?? 'event' }; }); },
    remove(id:string,version:number) {
      const row=db.prepare('SELECT payload FROM reminders WHERE owner=? AND id=?').get(owner,id);
      if(!row)throw new InputError('Evento no encontrado.');
      if(JSON.parse(row.payload as string).version!==version)throw new InputError('El evento cambió; consulta su detalle de nuevo.');
      db.prepare('DELETE FROM reminders WHERE owner=? AND id=?').run(owner,id);
      return {id,deleted:true};
    },
    create(input: EventInput & { idempotencyKey: string }): Reminder {
      const valid = validate(input), key = textField(input.idempotencyKey, 'Clave', 128);
      db.exec('SAVEPOINT reminder_write');
      try {
        const existing = db.prepare('SELECT original,payload FROM reminders WHERE owner=? AND key=?').get(owner, key);
        if (existing) {
          if (JSON.stringify(validate(JSON.parse(existing.original as string))) !== JSON.stringify(valid)) throw new InputError('Clave ya utilizada con otro contenido.');
          db.exec('RELEASE reminder_write'); return JSON.parse(existing.payload as string);
        }
        const now = new Date().toISOString();
        const saved: Reminder = { ...valid, id: randomUUID(), source: 'local', version: 1, archived: false, createdAt: now, updatedAt: now };
        db.prepare('INSERT INTO reminders VALUES(?,?,?,?,?)').run(owner, saved.id, key, JSON.stringify(valid), JSON.stringify(saved));
        db.exec('RELEASE reminder_write'); return saved;
      } catch (error) { db.exec('ROLLBACK TO reminder_write; RELEASE reminder_write'); throw error; }
    },
    edit(id: string, input: EventInput & { version: number; archived: boolean }): Reminder {
      if (typeof input?.archived !== 'boolean') throw new InputError('Estado de archivo inválido.');
      db.exec('SAVEPOINT reminder_write');
      try {
        const row = db.prepare('SELECT payload FROM reminders WHERE owner=? AND id=?').get(owner, id);
        if (!row) throw new InputError('Evento no encontrado.');
        const current: Reminder = JSON.parse(row.payload as string);
        const valid = validate({ ...input, kind: input.kind ?? current.kind });
        if (input.version !== current.version) throw new InputError('El evento cambió; actualiza antes de editar.');
        const saved = { ...current, ...valid, archived: input.archived, version: current.version + 1, updatedAt: new Date().toISOString() };
        db.prepare('UPDATE reminders SET payload=? WHERE owner=? AND id=?').run(JSON.stringify(saved), owner, id);
        db.exec('RELEASE reminder_write'); return saved;
      } catch (error) { db.exec('ROLLBACK TO reminder_write; RELEASE reminder_write'); throw error; }
    },
  };
}
