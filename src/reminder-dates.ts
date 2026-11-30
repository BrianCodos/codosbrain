import type { Reminder } from '../server/reminders.ts';
export const REMINDER_ZONE = 'America/Bogota';
export function bogotaDay(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: REMINDER_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  return ['year', 'month', 'day'].map(key => parts.find(part => part.type === key)!.value).join('-');
}
export function shiftDay(day: string, count: number) { const date = new Date(day + 'T12:00:00Z'); date.setUTCDate(date.getUTCDate() + count); return date.toISOString().slice(0, 10); }
export function shiftMonth(month: string, count: number) { const date = new Date(month + '-01T12:00:00Z'); date.setUTCMonth(date.getUTCMonth() + count); return date.toISOString().slice(0, 7); }
function overlaps(event: Reminder, start: string, end: string) {
  return event.allDay ? event.start < end && event.end > start : Date.parse(event.start) < Date.parse(end + 'T00:00:00-05:00') && Date.parse(event.end) > Date.parse(start + 'T00:00:00-05:00');
}
export function eventsOnDay(events: Reminder[], day: string) { return events.filter(event => overlaps(event, day, shiftDay(day, 1))); }
export function eventsInMonth(events: Reminder[], month: string) { return events.filter(event => overlaps(event, month + '-01', shiftMonth(month, 1) + '-01')); }
export function timeInput(iso: string) { return new Date(Date.parse(iso) - 5 * 60 * 60_000).toISOString().slice(0, 16); }
export function eventTime(event: Reminder) {
  const date = (value: string) => new Intl.DateTimeFormat('es-CO', { timeZone: REMINDER_ZONE, day: 'numeric', month: 'short', year: 'numeric', ...(event.allDay ? {} : { hour: '2-digit', minute: '2-digit' }) }).format(new Date(event.allDay ? value + 'T12:00:00Z' : value));
  if (event.allDay) return `${date(event.start)}${shiftDay(event.end, -1) === event.start ? '' : ' – ' + date(shiftDay(event.end, -1))} · Todo el día`;
  const end = bogotaDay(new Date(event.start)) === bogotaDay(new Date(event.end))
    ? new Intl.DateTimeFormat('es-CO', { timeZone: REMINDER_ZONE, hour: '2-digit', minute: '2-digit' }).format(new Date(event.end))
    : date(event.end);
  return `${date(event.start)} – ${end}`;
}
