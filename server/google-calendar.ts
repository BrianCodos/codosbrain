import type { DatabaseSync } from 'node:sqlite';
import { GoogleOAuth, type Credentials } from './google-oauth.ts';
export type { Credentials } from './google-oauth.ts';
import { InputError, textField } from './store.ts';
import { eventInstant, type Reminder } from './reminders.ts';

export const GOOGLE_SCOPES = 'https://www.googleapis.com/auth/calendar.events.readonly https://www.googleapis.com/auth/calendar.calendarlist.readonly';

export interface CalendarSummary { id: string; name: string; primary: boolean }
export interface ConnectionStatus { configured: boolean; connected: boolean }
export function calendarAuthStore(db: DatabaseSync, owner: string) {
  db.exec('CREATE TABLE IF NOT EXISTS calendar_auth (owner TEXT PRIMARY KEY, payload TEXT NOT NULL)');
  return {
    load(): Credentials | null { const row = db.prepare('SELECT payload FROM calendar_auth WHERE owner=?').get(owner); return row ? JSON.parse(row.payload as string) : null; },
    save(value: Credentials) { db.prepare('INSERT INTO calendar_auth VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET payload=excluded.payload').run(owner, JSON.stringify(value)); },
  };
}
export function monthRange(month: string) {
  if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)) throw new InputError('Mes inválido.');
  const year = Number(month.slice(0, 4)), m = Number(month.slice(5));
  const next = `${m === 12 ? year + 1 : year}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}`;
  return { start: month + '-01T00:00:00-05:00', end: next + '-01T00:00:00-05:00' };
}
export class GoogleCalendar extends GoogleOAuth {
  constructor(auth: ReturnType<typeof calendarAuthStore>, origin: string, transport = fetch) { super(auth, origin, transport, { scope: GOOGLE_SCOPES, callback: '/api/google/callback' }); }
  private async pages(path: string, params = new URLSearchParams()): Promise<any[]> {
    const token = await this.accessToken(), generation = this.generation, items: any[] = [];
    const visited = new Set<string>();
    for (let page = 0; page < 100; page++) {
      const response = await this.send('https://www.googleapis.com/calendar/v3/' + path + '?' + params, { headers: { Authorization: 'Bearer ' + token } });
      if (generation !== this.generation) throw new InputError('La conexión cambió; vuelve a consultar.');
      if (!response.ok) throw new InputError(response.status === 401 || response.status === 403 ? 'Google rechazó el acceso. Revisa los permisos, habilita Calendar API o vuelve a conectar.' : 'Google no pudo cargar el calendario. Intenta actualizar de nuevo.');
      const data = await response.json() as any;
      if (data.items !== undefined && !Array.isArray(data.items)) throw new InputError('Respuesta de calendario inválida.');
      items.push(...(data.items ?? []));
      if (!data.nextPageToken) return items;
      if (typeof data.nextPageToken !== 'string' || visited.has(data.nextPageToken)) break;
      visited.add(data.nextPageToken); params.set('pageToken', data.nextPageToken);
    }
    throw new InputError('Google devolvió demasiadas páginas; no se muestra una agenda incompleta.');
  }
  async calendars(): Promise<CalendarSummary[]> {
    if (!this.status().connected) return [];
    return (await this.pages('users/me/calendarList')).filter(row => typeof row.id === 'string').map(row => ({ id: row.id, name: row.summaryOverride || row.summary || 'Calendario', primary: !!row.primary }));
  }
  async events(month: string, calendarId: string): Promise<Reminder[]> {
    const range = monthRange(month);
    if (!this.status().connected) return [];
    textField(calendarId, 'Calendario', 1024);
    const rows = await this.pages('calendars/' + encodeURIComponent(calendarId) + '/events', new URLSearchParams({ timeMin: range.start, timeMax: range.end, singleEvents: 'true', orderBy: 'startTime', showDeleted: 'false', maxResults: '250', timeZone: 'America/Bogota', fields: 'nextPageToken,items(id,status,summary,description,location,start,end,updated)' }));
    return rows.filter(row => row.status !== 'cancelled').map(row => {
      const allDay = !!row.start?.date;
      return { id: 'google:' + calendarId + ':' + row.id, source: 'google', title: row.summary || 'Sin título', notes: row.description || '', location: row.location || '', start: eventInstant(allDay ? row.start?.date : row.start?.dateTime, allDay), end: eventInstant(allDay ? row.end?.date : row.end?.dateTime, allDay), allDay, version: 0, archived: false, createdAt: '', updatedAt: row.updated || '' };
    });
  }
}
