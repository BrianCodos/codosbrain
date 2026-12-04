import {clinicalStore} from './clinical-history.ts';
import {healthProfileStore} from './health-profile.ts';
import { chatMemoryStore } from './chat-memory.ts';
import {notificationStore} from './notifications.ts';
import { documentsStore } from './documents.ts';
import {expenseFiles} from './expense-supports.ts';
import { telegramDeliveryStore } from './telegram-channel.ts';
import { notesStore } from './notes.ts';
import { accessStore } from './access.ts';
import { agentStore } from './agent-store.ts';
import type { AgentAction, AgentSource } from './agent-store.ts';
import { DatabaseSync } from 'node:sqlite';
import { pappyStore } from './pappy.ts';
import { connectorsStore } from './connectors-store.ts';
import { informationStore, sourceOf } from './information.ts';
import { randomUUID } from 'node:crypto';
import { localCommand } from './commands.ts';
import { financeStore } from './finance.ts';
import { remindersStore } from './reminders.ts';
import { calendarAuthStore } from './google-calendar.ts';
import type { DeploymentSecrets } from './deployment-env.ts';
import type { MarketSeries } from '../src/investment-model.ts';

export interface ExpenseInput { fileIds?:string[]; concept: string; amountCop: string; category: string; date: string; idempotencyKey: string }
export interface Expense extends ExpenseInput { id: string; createdAt: string }
export interface MemoryInput { text: string; source: string; idempotencyKey: string }
export interface Memory extends MemoryInput { id: string; createdAt: string; updatedAt: string; version: number }
export interface ChatEntry { attachments?:{id:string;name:string;mimeType:string;size:number}[]; id: string; text: string; reply: string; navigate?: string; createdAt: string; idempotencyKey: string; agent?:{turnId:string;status:'complete'|'failed';sources:AgentSource[];actions:AgentAction[];trace:{tool:string;ok:boolean}[]} }
export class InputError extends Error {}
export function textField(value: unknown, label: string, max = 200): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new InputError(`${label}: texto obligatorio (máximo ${max}).`);
  return value.trim();
}
function expenseInput(input: ExpenseInput): ExpenseInput {
  if (typeof input?.amountCop !== 'string' || !/^[1-9][0-9]{0,18}$/.test(input.amountCop) || BigInt(input.amountCop) > 9223372036854775807n) throw new InputError('Importe: usa pesos COP enteros positivos, máximo 9223372036854775807.');
  if (typeof input.date !== 'string' || !/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(input.date) || !Number.isFinite(Date.parse(input.date)) || new Date(input.date).toISOString().slice(0,10) !== input.date) throw new InputError('Fecha inválida.');
  return { concept: textField(input.concept, 'Concepto'), amountCop: input.amountCop, category: textField(input.category, 'Categoría', 80), date: input.date, idempotencyKey: textField(input.idempotencyKey, 'Clave', 128) };
}
export function openStore(filename: string, secrets:DeploymentSecrets={}) {
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS expenses (owner TEXT NOT NULL, key TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(owner,key));
    CREATE TABLE IF NOT EXISTS memories (owner TEXT NOT NULL, id TEXT NOT NULL, key TEXT NOT NULL, original TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(owner,id), UNIQUE(owner,key));
    CREATE TABLE IF NOT EXISTS chat (owner TEXT NOT NULL, key TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(owner,key));
    CREATE TABLE IF NOT EXISTS market_cache (key TEXT PRIMARY KEY, payload TEXT NOT NULL);`);
  const owner = 'local';
  const chatMemory = chatMemoryStore(db, owner);
  const agent = agentStore(db,owner);
  const connectors=connectorsStore(db,owner,filename,secrets);
  const documents=documentsStore(db,owner);
  const base = {
    notifications:notificationStore(db,owner),
    healthProfile:healthProfileStore(db,owner),
    clinical:clinicalStore(db,owner,documents.get),
    documents,
    notes: notesStore(db,owner,documents.get),
    telegramDelivery: telegramDeliveryStore(db,owner),
    agent,
    access: accessStore(db),
    chatMemory,
    pappy: pappyStore(db, owner),
    connectors,
    marketCache: {
      read(key: string): MarketSeries | undefined { const row = db.prepare('SELECT payload FROM market_cache WHERE key=?').get(key); return row ? JSON.parse(row.payload as string) : undefined; },
      write(key: string, value: MarketSeries) { db.prepare('INSERT INTO market_cache VALUES(?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload').run(key, JSON.stringify(value)); },
    },
    reminders: remindersStore(db, owner),
    calendarAuth: secrets.google ? connectors.calendarAuth : calendarAuthStore(db, owner),
    finance: financeStore(db, owner),
    listExpenses(): Expense[] { return db.prepare('SELECT payload FROM expenses WHERE owner=? ORDER BY rowid DESC').all(owner).map(r => JSON.parse(r.payload as string)); },
    addExpense(input: ExpenseInput): Expense {
      const valid = {...expenseInput(input),fileIds:expenseFiles(db,owner,input.fileIds)};
      db.exec('SAVEPOINT local_write');
      try {
        const existing = db.prepare('SELECT payload FROM expenses WHERE owner=? AND key=?').get(owner, valid.idempotencyKey);
        if (existing) {
          const saved = JSON.parse(existing.payload as string) as Expense;
          if (JSON.stringify({...expenseInput(saved),fileIds:saved.fileIds??[]}) !== JSON.stringify(valid)) throw new InputError('Clave ya utilizada con otro contenido.');
          db.exec('RELEASE local_write');
          return saved;
        }
        const saved = { ...valid, id: randomUUID(), createdAt: new Date().toISOString() };
        db.prepare('INSERT INTO expenses VALUES(?,?,?)').run(owner, valid.idempotencyKey, JSON.stringify(saved));
        db.exec('RELEASE local_write');
        return saved;
      } catch (error) { db.exec('ROLLBACK TO local_write; RELEASE local_write'); throw error; }
    },
    listMemories(): Memory[] { return db.prepare('SELECT payload FROM memories WHERE owner=? ORDER BY rowid DESC').all(owner).map(r => JSON.parse(r.payload as string)); },
    removeMemory(id:string,version:number) {
      const row=db.prepare('SELECT payload FROM memories WHERE owner=? AND id=?').get(owner,id);
      if(!row)throw new InputError('Memoria no encontrada.');
      if(JSON.parse(row.payload as string).version!==version)throw new InputError('La memoria cambió; consulta su detalle de nuevo.');
      db.prepare('DELETE FROM memories WHERE owner=? AND id=?').run(owner,id);return {id,deleted:true};
    },
    addMemory(input: MemoryInput): Memory {
      const valid = { text: textField(input?.text, 'Texto', 4000), source: textField(input?.source, 'Procedencia'), idempotencyKey: textField(input?.idempotencyKey, 'Clave', 128) };
      db.exec('SAVEPOINT local_write');
      try {
        const existing = db.prepare('SELECT original,payload FROM memories WHERE owner=? AND key=?').get(owner, valid.idempotencyKey);
        if (existing) {
          if (existing.original !== JSON.stringify(valid)) throw new InputError('Clave ya utilizada con otro contenido.');
          db.exec('RELEASE local_write'); return JSON.parse(existing.payload as string);
        }
        const now = new Date().toISOString();
        const saved = { ...valid, id: randomUUID(), createdAt: now, updatedAt: now, version: 1 };
        db.prepare('INSERT INTO memories VALUES(?,?,?,?,?)').run(owner, saved.id, valid.idempotencyKey, JSON.stringify(valid), JSON.stringify(saved));
        db.exec('RELEASE local_write'); return saved;
      } catch (error) { db.exec('ROLLBACK TO local_write; RELEASE local_write'); throw error; }
    },
    editMemory(id: string, input: { text: string; source: string; version: number }): Memory {
      const text = textField(input?.text, 'Texto', 4000), source = textField(input?.source, 'Procedencia');
      db.exec('SAVEPOINT local_write');
      try {
        const row = db.prepare('SELECT payload FROM memories WHERE owner=? AND id=?').get(owner, id);
        if (!row) throw new InputError('Memoria no encontrada.');
        const current = JSON.parse(row.payload as string) as Memory;
        if (input.version !== current.version) throw new InputError('La memoria cambió; recarga antes de corregir.');
        const saved = { ...current, text, source, updatedAt: new Date().toISOString(), version: current.version + 1 };
        db.prepare('UPDATE memories SET payload=? WHERE owner=? AND id=?').run(JSON.stringify(saved), owner, id);
        db.exec('RELEASE local_write'); return saved;
      } catch (error) { db.exec('ROLLBACK TO local_write; RELEASE local_write'); throw error; }
    },
    listChat(): ChatEntry[] { return db.prepare('SELECT payload FROM chat WHERE owner=? ORDER BY rowid').all(owner).map(r => {const row=JSON.parse(r.payload as string) as ChatEntry;return row.agent?{...row,agent:{...row.agent,actions:agent.actions(row.agent.turnId)}}:row;}); },
    saveAgentReply(entry: ChatEntry): ChatEntry {
      const existing=db.prepare('SELECT payload FROM chat WHERE owner=? AND key=?').get(owner,entry.idempotencyKey);
      if(existing){const saved=JSON.parse(existing.payload as string);if(saved.text!==entry.text)throw new InputError('Clave utilizada con otro contenido.');return saved;}
      db.exec('SAVEPOINT agent_chat');
      try{db.prepare('INSERT INTO chat VALUES(?,?,?)').run(owner,entry.idempotencyKey,JSON.stringify(entry));chatMemory.compact([entry]);db.exec('RELEASE agent_chat');return entry;}
      catch(error){db.exec('ROLLBACK TO agent_chat; RELEASE agent_chat');throw error;}
    },
    sendCommand(input: { text: string; idempotencyKey: string }): ChatEntry {
      const text = textField(input?.text, 'Mensaje', 4000), key = textField(input?.idempotencyKey, 'Clave', 128);
      db.exec('SAVEPOINT local_write');
      try {
        const row = db.prepare('SELECT payload FROM chat WHERE owner=? AND key=?').get(owner, key);
        if (row) {
          const saved = JSON.parse(row.payload as string) as ChatEntry;
          if (saved.text !== text) throw new InputError('Clave ya utilizada con otro contenido.');
          db.exec('RELEASE local_write'); return saved;
        }
        const command = text.toLowerCase();
        let response = localCommand(text, this.listExpenses(), this.listMemories());
        if (command === '/memoria' || command.startsWith('/memoria ')) {
          const query=text.slice('/memoria'.length).trim();
          const docs=chatMemory.search(query);
          const manual=this.listMemories().filter(m=>m.text.toLowerCase().includes(query.toLowerCase()));
          response={reply:[...docs.map(d=>d.summary+'\nArchivo: '+d.filename),...manual.map(m=>m.text+' · '+m.source)].join('\n\n') || 'No encontré memorias para esa consulta.',navigate:'Memoria'};
        }
        if (!text.startsWith('/')) response={reply:'Mensaje guardado en tu memoria. Puedes consultarlo con /memoria y corregir el resumen en Configuración → Memoria.'};
        if (command === '/correo') {
          const config = base.connectors.config(), rows = information.list();
          response = { reply: `Procesamiento ${config.enabled ? 'activado' : 'pausado'}. Límite: ${config.dailyLimit} análisis por día. ${rows.filter(r => r.status === 'queued').length} en cola; ${rows.filter(r => r.status === 'review').length} por revisar. Abre Información para consultar el origen y resultado de cada mensaje.`, navigate: 'Mi espacio' };
        }
        if (command === '/pausarcorreo') { base.connectors.enable(false); response = { reply: 'Procesamiento del correo pausado. Los datos y análisis pendientes se conservan.', navigate: 'Configuración' }; }
        if (command === '/activarcorreo') {
          if (!base.connectors.auth.load()?.refreshToken) throw new InputError('Conecta Gmail en Apps conectadas.');
          base.connectors.enable(true); response = { reply: 'Procesamiento del correo activado. Consulta Apps conectadas para ver su avance y consumo.', navigate: 'Configuración' };
        }
        const saved = { id: randomUUID(), text, idempotencyKey: key, createdAt: new Date().toISOString(), ...response };
        db.prepare('INSERT INTO chat VALUES(?,?,?)').run(owner, key, JSON.stringify(saved));
        chatMemory.compact([saved]);
        db.exec('RELEASE local_write'); return saved;
      } catch (error) { db.exec('ROLLBACK TO local_write; RELEASE local_write'); throw error; }
    },
    close() { db.close(); },
  };
  const information = informationStore(db, owner, (item, mail, key) => {
    const source = sourceOf(mail);
    const notes = item.summary + '\n' + (item.amount ? item.currency + ' ' + item.amount + '\n' : '') + 'Evidencia: ' + item.evidence + '\nOrigen: ' + source;
    if (['bill', 'event', 'task'].includes(item.kind) && item.date) {
      const next = new Date(item.date + 'T00:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
      const record = base.reminders.create({ title: item.title, notes: notes.slice(0, 4000), location: '', start: item.date, end: next.toISOString().slice(0, 10), allDay: true, kind: item.kind === 'bill' ? 'bill' : item.kind === 'task' ? 'reminder' : 'event', idempotencyKey: key });
      return { section: 'Calendario', id: record.id };
    }
    const record = base.addMemory({ text: (item.title + '\n' + notes).slice(0, 4000), source: source.slice(0, 200), idempotencyKey: key });
    return { section: 'Memoria', id: record.id };
  });
  chatMemory.compact(base.listChat());
  return { ...base, information };
}
