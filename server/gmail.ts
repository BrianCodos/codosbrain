import { GoogleOAuth, type GoogleAuthStore } from './google-oauth.ts';
import { InputError } from './store.ts';
import type { Mail } from './information.ts';

export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
export class Gmail extends GoogleOAuth {
  constructor(auth: GoogleAuthStore, origin: string, transport = fetch) { super(auth, origin, transport, { scope: GMAIL_SCOPE, callback: '/api/gmail/callback' }); }
  private async get(path: string, params = new URLSearchParams()): Promise<any> {
    const generation = this.generation, token = await this.accessToken();
    const response = await this.send('https://gmail.googleapis.com/gmail/v1/users/me/' + path + '?' + params, { headers: { Authorization: 'Bearer ' + token } });
    if (generation !== this.generation) throw new InputError('La conexión cambió.');
    if (response.status === 404) return null;
    if (!response.ok) throw new InputError(response.status === 401 || response.status === 403 ? 'Gmail rechazó el acceso. Habilita Gmail API y vuelve a conectar.' : 'No se pudo consultar Gmail. Inténtalo más tarde.');
    return response.json();
  }
  async profile(): Promise<{ emailAddress: string; historyId: string }> {
    const data = await this.get('profile');
    if (typeof data?.emailAddress !== 'string' || !/^\d+$/.test(data?.historyId)) throw new InputError('Perfil de Gmail inválido.');
    return data;
  }
  async changes(cursor: string, since: string, active: () => boolean = () => true) {
    const profile = await this.profile(), ids = new Set<string>();
    let next = '', resultCursor = profile.historyId, fallback = !cursor;
    const visited = new Set<string>();
    for (let page = 0; page < 100; page++) {
      if (!active()) throw new InputError('Consulta de Gmail pausada.');
      const params = fallback ? new URLSearchParams({ q: `after:${Math.floor(Date.parse(since) / 1000) - 300} -in:sent -in:drafts`, includeSpamTrash: 'true', maxResults: '100' }) : new URLSearchParams({ startHistoryId: cursor, historyTypes: 'messageAdded', maxResults: '100' });
      if (next) params.set('pageToken', next);
      const data = await this.get(fallback ? 'messages' : 'history', params);
      if (!data) { if (fallback) throw new InputError('Historial de Gmail no disponible.'); fallback = true; next = ''; visited.clear(); continue; }
      if (!fallback && typeof data.historyId !== 'string') throw new InputError('Historial de Gmail inválido.');
      const messages = fallback ? data.messages ?? [] : (data.history ?? []).flatMap((row: any) => (row.messagesAdded ?? []).map((added: any) => added.message));
      if (!Array.isArray(messages)) throw new InputError('Listado de Gmail inválido.');
      for (const message of messages) { if (!/^[a-zA-Z0-9_-]{1,200}$/.test(message?.id)) throw new InputError('ID de Gmail inválido.'); ids.add(message.id); }
      if (ids.size > 2000) throw new InputError('Hay más de 2000 novedades. Sincronización detenida sin adelantar el cursor.');
      if (!fallback) resultCursor = data.historyId;
      if (!data.nextPageToken) {
        const messages: Mail[] = [];
        for (const id of ids) {
          if (!active()) throw new InputError('Consulta de Gmail pausada.');
          const data = await this.get('messages/' + encodeURIComponent(id), new URLSearchParams({ format: 'full' }));
          if (!data || data.labelIds?.some((label: string) => ['SENT', 'DRAFT'].includes(label))) continue;
          messages.push(decodeMail(data, profile.emailAddress));
        }
        return { account: profile.emailAddress, cursor: resultCursor, messages };
      }
      next = data.nextPageToken;
      if (typeof next !== 'string' || visited.has(next)) break;
      visited.add(next);
    }
    throw new InputError('No se pudo completar la paginación de Gmail.');
  }
}

export function decodeMail(data: any, account: string): Mail {
  let attachments = false, text = '', html = '', visited = 0;
  function walk(part: any, depth = 0) {
    if (!part || depth > 20 || ++visited > 200) return;
    if (part.filename || part.body?.attachmentId) { attachments = true; return; }
    const value = typeof part.body?.data === 'string' ? Buffer.from(part.body.data, 'base64url').toString('utf8') : '';
    if (part.mimeType === 'text/plain') text += value + '\n';
    if (part.mimeType === 'text/html') html += value + '\n';
    if (Array.isArray(part.parts)) for (const child of part.parts) walk(child, depth + 1);
  }
  walk(data.payload);
  // HTML remains plain text and is never rendered, executed or fetched.
  if (!text.trim()) text = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim() || String(data.snippet ?? '');
  const header = (name: string) => String(data.payload?.headers?.find((row: any) => String(row.name).toLowerCase() === name)?.value ?? '').slice(0, 500);
  const received = Number(data.internalDate);
  if (!Number.isFinite(received) || !/^[a-zA-Z0-9_-]{1,200}$/.test(data.id) || typeof data.threadId !== 'string') throw new InputError('Mensaje de Gmail inválido.');
  return { account, id: data.id, threadId: data.threadId, subject: header('subject'), from: header('from'), receivedAt: new Date(received).toISOString(), text: text.trim().slice(0, 24000), attachments, truncated: text.trim().length > 24000 || visited > 200 };
}
