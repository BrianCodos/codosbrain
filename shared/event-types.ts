// The event type is independent of its source (local, Google or a future bot).
export const eventTypes = {
  event: { label: 'Evento', color: 'var(--color-event)' },
  reminder: { label: 'Recordatorio', color: 'var(--color-reminder)' },
  medical: { label: 'Cita médica', color: 'var(--color-medical)' },
  exam: { label: 'Examen médico', color: 'var(--color-medical)' },
  bill: { label: 'Pago de factura', color: 'var(--color-bill)' },
  meeting: { label: 'Reunión', color: 'var(--color-meeting)' },
} as const;
export type EventKind = keyof typeof eventTypes;
export function isEventKind(value: unknown): value is EventKind { return typeof value === 'string' && Object.hasOwn(eventTypes, value); }
export function eventType(value: unknown) { return eventTypes[isEventKind(value) ? value : 'event']; }
