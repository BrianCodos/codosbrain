import type { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { InputError, textField } from './store.ts';
import { validDate } from './reminders.ts';

export interface Mail { account: string; id: string; threadId: string; subject: string; from: string; receivedAt: string; text: string; attachments: boolean; truncated: boolean }
export const informationKinds = ['bill', 'event', 'task', 'subscription', 'order', 'memory', 'other'] as const;
export type InformationKind = typeof informationKinds[number];
export interface InformationItem { kind: InformationKind; title: string; summary: string; evidence: string; date: string; amount: string; currency: string; reference: string }
export interface InformationRow { key: string; mail: Mail; status: 'queued' | 'saved' | 'review' | 'ignored'; reason: string; items: InformationItem[]; links: { section: string; id: string }[]; attempts: number; createdAt: string; updatedAt: string; staged?: unknown; version?:number }
export const mailKey = (account: string, id: string) => createHash('sha256').update(account + ':' + id).digest('hex');
export const sourceOf = (mail: Mail) => `Gmail · ${mail.account} · ${mail.id}`;

function supportedDate(date: string, evidence: string) {
  if (!date || evidence.includes(date)) return true;
  const [year, month, day] = date.split('-').map(Number);
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return new RegExp(`\\b0?${day}\\s+(?:de\\s+)?${months[month - 1]}\\s+(?:de[l]?\\s+)?${year}\\b`, 'i').test(evidence);
}
function supportedAmount(amount: string, currency: string, evidence: string) {
  if (!amount) return true;
  if (!new RegExp(`\\b${currency}\\b`).test(evidence)) return false;
  return (evidence.match(/\b\d[\d.,]*\d\b|\b\d\b/g) ?? []).some(raw => {
    let canonical: string;
    if (/^\d+$/.test(raw)) canonical = raw + '.00';
    else if (/^\d+[.,]\d{2}$/.test(raw)) canonical = raw.replace(',', '.');
    else if (/^\d{1,3}(?:\.\d{3})+(?:,\d{2})?$/.test(raw)) canonical = raw.replaceAll('.', '').replace(',', '.') + (raw.includes(',') ? '' : '.00');
    else if (/^\d{1,3}(?:,\d{3})+(?:\.\d{2})?$/.test(raw)) canonical = raw.replaceAll(',', '') + (raw.includes('.') ? '' : '.00');
    else return false;
    return canonical === amount;
  });
}

function validateAnalysis(input: any, mail: Mail): { disposition: 'save' | 'review' | 'ignore'; reason: string; items: InformationItem[] } {
  if (!input || !['save', 'review', 'ignore'].includes(input.disposition) || !Array.isArray(input.items) || input.items.length > 8) throw new InputError('Análisis incompleto.');
  const reason = textField(input.reason, 'Motivo', 500);
  const content = `${mail.subject}\n${mail.text}`;
  const items = input.items.map((item: any): InformationItem => {
    if (!item || !informationKinds.includes(item.kind)) throw new InputError('Destino no reconocido.');
    const evidence = textField(item.evidence, 'Evidencia', 1500);
    if (!content.includes(evidence)) throw new InputError('La evidencia no coincide con el correo.');
    if (typeof item.date !== 'string' || (item.date !== '' && !validDate(item.date))) throw new InputError('Fecha inválida.');
    if (typeof item.amount !== 'string' || (item.amount !== '' && !/^(0|[1-9]\d{0,14})\.\d{2}$/.test(item.amount))) throw new InputError('Importe inválido.');
    if (!['', 'COP', 'USD', 'EUR'].includes(item.currency) || !!item.amount !== !!item.currency) throw new InputError('Moneda ausente o no admitida.');
    if (!supportedDate(item.date, evidence) || !supportedAmount(item.amount, item.currency, evidence)) throw new InputError('Fecha o importe sin evidencia verificable. Revisa los datos.');
    if (['bill', 'event', 'task'].includes(item.kind) && /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:am|pm|a\.\s*m\.|p\.\s*m\.)/i.test(evidence)) throw new InputError('El correo indica una hora. Revisa el horario antes de crear un evento.');
    if (typeof item.reference !== 'string' || item.reference.length > 200) throw new InputError('Referencia inválida.');
    return { kind: item.kind, title: textField(item.title, 'Título'), summary: textField(item.summary, 'Resumen', 2000), evidence, date: item.date, amount: item.amount, currency: item.currency, reference: item.reference };
  });
  if (input.disposition === 'save' && !items.length) throw new InputError('No se extrajo información.');
  if (input.disposition === 'ignore' && items.length) throw new InputError('Análisis contradictorio.');
  return { disposition: input.disposition, reason, items };
}

export function informationStore(db: DatabaseSync, owner: string, project: (item: InformationItem, mail: Mail, key: string) => { section: string; id: string } | undefined) {
  db.exec(`CREATE TABLE IF NOT EXISTS information (owner TEXT NOT NULL, key TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(owner,key));`);
  db.exec('CREATE TABLE IF NOT EXISTS information_exclusions(owner TEXT NOT NULL,key TEXT NOT NULL,PRIMARY KEY(owner,key))');
  function list(): InformationRow[] { return db.prepare('SELECT payload FROM information WHERE owner=? ORDER BY rowid DESC').all(owner).map(row => JSON.parse(row.payload as string)); }
  function get(key: string): InformationRow | undefined { const row = db.prepare('SELECT payload FROM information WHERE owner=? AND key=?').get(owner, key); return row ? JSON.parse(row.payload as string) : undefined; }
  function save(row: InformationRow) { row.version=(get(row.key)?.version??0)+1;db.prepare('INSERT INTO information VALUES(?,?,?) ON CONFLICT(owner,key) DO UPDATE SET payload=excluded.payload').run(owner, row.key, JSON.stringify(row)); }
  function atomic<T>(work: () => T): T { db.exec('SAVEPOINT information_write'); try { const result = work(); db.exec('RELEASE information_write'); return result; } catch (e) { db.exec('ROLLBACK TO information_write; RELEASE information_write'); throw e; } }
  return {
    list, get,
    remove(key:string,version:number) {
      return atomic(()=>{
        const row=get(key);if(!row||(row.version??0)!==version)throw new InputError('La información cambió o no existe.');
        db.prepare('INSERT OR IGNORE INTO information_exclusions VALUES(?,?)').run(owner,key);
        db.prepare('DELETE FROM information WHERE owner=? AND key=?').run(owner,key);
        return {id:key,deleted:true};
      });
    },
    remember(key: string, input: { text: string; version: string }) {
      return atomic(() => {
        const row = get(key); if (!row) throw new InputError('Correo no encontrado.');
        const summary = textField(input?.text, 'Nota revisada', 2000);
        if (row.status === 'saved' && row.reason === 'Nota revisada y guardada por el usuario.' && row.items[0]?.summary === summary) return row;
        if (row.status !== 'review' || row.updatedAt !== input.version) throw new InputError('El correo cambió. Actualiza antes de guardar.');
        const item: InformationItem = { kind: 'memory', title: row.mail.subject.slice(0, 200) || 'Nota desde Gmail', summary, evidence: (row.mail.subject || row.mail.text).slice(0, 1500), date: '', amount: '', currency: '', reference: '' };
        const link = project(item, row.mail, `mail:${row.key}:review`);
        row.items = [item]; row.links = link ? [link] : []; row.status = 'saved'; row.reason = 'Nota revisada y guardada por el usuario.'; row.updatedAt = new Date().toISOString(); save(row); return row;
      });
    },
    stage(key: string, result: unknown) { const row = get(key); if (!row || row.status !== 'queued') throw new InputError('Correo no disponible.'); row.staged = result; save(row); },
    pending(account?: string) { return list().filter(row => row.status === 'queued' && (!account || row.mail.account === account) && row.attempts < 3).reverse(); },
    enqueue(messages: Mail[]) {
      atomic(() => { for (const mail of messages) {
        const key = mailKey(mail.account, mail.id); if (get(key)||db.prepare('SELECT key FROM information_exclusions WHERE owner=? AND key=?').get(owner,key)) continue;
        if (!/^[a-zA-Z0-9_-]{1,200}$/.test(mail.id) || !mail.account || mail.text.length > 24000) throw new InputError('Correo inválido.');
        const now = new Date().toISOString();
        save({ key, mail, status: 'queued', reason: '', items: [], links: [], attempts: 0, createdAt: now, updatedAt: now });
      } });
    },
    complete(account: string, id: string, input: unknown) {
      return atomic(() => {
        const row = get(mailKey(account, id)); if (!row) throw new InputError('Correo no encontrado.');
        if (row.status !== 'queued') return row;
        let analysis: ReturnType<typeof validateAnalysis>;
        try { analysis = validateAnalysis(input, row.mail); }
        catch (error) { row.status = 'review'; row.reason = error instanceof InputError ? error.message : 'Respuesta de análisis inválida.'; row.updatedAt = new Date().toISOString(); save(row); return row; }
        row.items = analysis.items; row.reason = analysis.reason;
        row.status = analysis.disposition === 'save' ? 'saved' : analysis.disposition === 'ignore' ? 'ignored' : 'review';
        if (row.mail.attachments || row.mail.truncated) { row.status = 'review'; row.reason = 'El correo contiene adjuntos o texto incompleto; requiere revisión.'; }
        if (row.status === 'saved') {
          const previous = list().filter(other => other.key !== row.key && other.status === 'saved' && other.mail.account === account);
          if (previous.some(other => other.mail.threadId === row.mail.threadId || other.items.some(a => row.items.some(b => a.kind === b.kind && ((a.reference && a.reference === b.reference && other.mail.from === row.mail.from) || (a.title === b.title && a.date === b.date)))))) {
            row.status = 'review'; row.reason = 'Posible actualización o duplicado de información existente. Revisa antes de incorporar.';
          }
        }
        if (row.status === 'saved') row.links = row.items.map((item, index) => project(item, row.mail, `mail:${row.key}:${index}`)).filter((link): link is { section: string; id: string } => !!link);
        row.updatedAt = new Date().toISOString(); save(row); return row;
      });
    },
    failure(key: string) { const row = get(key); if (!row || row.status !== 'queued') return; row.attempts++; row.reason = 'No se pudo analizar. Se reintentará hasta tres veces; cada intento puede consumir API.'; if (row.attempts >= 3) { row.status = 'review'; row.reason = 'No se pudo analizar tras tres intentos. Revisa la configuración y reintenta manualmente.'; } save(row); },
    retry(key: string) { const row = get(key); if (!row || row.status !== 'review') throw new InputError('Solo se reintentan correos por revisar.'); row.status = 'queued'; row.attempts = 0; row.reason = ''; row.staged = undefined; save(row); },
    dismiss(key: string) { const row = get(key); if (!row || row.status !== 'review') throw new InputError('Solo se omiten correos por revisar.'); row.status = 'ignored'; row.reason = 'Omitido por el usuario; correo conservado.'; save(row); },
  };
}
