import type { DisplayReminder } from './reminder-demo.ts';
import { bogotaDay, shiftDay } from './reminder-dates.ts';

// Authorized UI fixtures. Never send these records to a store, account or external calendar.
const payments = [
  { key: 'internet', day: 3, title: 'Pagar factura de internet', amountCop: '119900' },
  { key: 'mobile', day: 8, title: 'Plan de celular', amountCop: '59900' },
  { key: 'energy', day: 18, title: 'Pagar factura de energía', amountCop: '186400' },
  { key: 'rent', day: 25, title: 'Administración del hogar', amountCop: '285000' },
] as const;

export function previewPayments(month: string): DisplayReminder[] {
  return payments.map(row => {
    const start = `${month}-${String(row.day).padStart(2, '0')}`;
    return { id: `preview-payment:${month}:${row.key}`, source: 'local', demo: true, kind: 'bill', title: row.title,
      amountCop: row.amountCop, start, end: shiftDay(start, 1), allDay: true,
      notes: '', location: '', version: 0, archived: false, createdAt: '', updatedAt: '' };
  });
}

export function upcomingPreviewPayments(today = bogotaDay()): DisplayReminder[] {
  const [year, month] = today.split('-').map(Number);
  return [0, 1].flatMap(offset => {
    const date = new Date(Date.UTC(year, month - 1 + offset, 1));
    return previewPayments(date.toISOString().slice(0, 7));
  }).filter(row => row.start >= today).slice(0, 4);
}
