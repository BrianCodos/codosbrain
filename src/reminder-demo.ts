import type { Reminder } from '../server/reminders.ts';
import type { EventKind } from '../shared/event-types.ts';
import { shiftDay } from './reminder-dates.ts';
import { previewPayments } from './preview-payments.ts';

export interface DisplayReminder extends Reminder { demo?: boolean; amountCop?: string }
// Explicit preview data only. Never POST these examples to the local or Google API.
export function demoReminders(month: string): DisplayReminder[] {
  const examples: { day: number; title: string; kind: EventKind; time?: string; location: string; notes: string }[] = [
    { day: 5, title: 'Consulta médica general', kind: 'medical', time: '09', location: 'Consultorio', notes: '' },
    { day: 8, title: 'Recoger un paquete', kind: 'reminder', time: '16', location: 'Punto de entrega', notes: 'Llevar el número de seguimiento.' },
    { day: 11, title: 'Reunión de proyecto', kind: 'meeting', time: '10', location: 'Videollamada', notes: 'Revisar avances y próximos pasos.' },
    { day: 14, title: 'Cena con amigos', kind: 'event', time: '19', location: 'Restaurante', notes: '' },
    { day: 21, title: 'Control odontológico', kind: 'medical', time: '14', location: 'Centro dental', notes: '' },
    { day: 24, title: 'Renovar un documento', kind: 'reminder', time: '11', location: '', notes: 'Revisar los requisitos del trámite.' },
    { day: 26, title: 'Revisión semanal de planes', kind: 'meeting', time: '17', location: 'Videollamada', notes: 'Organizar pendientes de la próxima semana.' },
    { day: 28, title: 'Taller de fotografía', kind: 'event', time: '15', location: 'Estudio', notes: 'Preparar la cámara.' },
  ];
  const events: DisplayReminder[] = examples.map((row, index) => {
    const day = `${month}-${String(row.day).padStart(2, '0')}`;
    return { id: `demo:${month}:${index}`, source: 'local', demo: true, title: row.title, kind: row.kind, notes: row.notes, location: row.location, start: row.time ? `${day}T${row.time}:00:00-05:00` : day, end: row.time ? `${day}T${String(Number(row.time) + 1).padStart(2, '0')}:00:00-05:00` : shiftDay(day, 1), allDay: !row.time, version: 0, archived: false, createdAt: '', updatedAt: '' };
  });
  return [...events, ...previewPayments(month)].sort((a,b) => a.start.localeCompare(b.start));
}
