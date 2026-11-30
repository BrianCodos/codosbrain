import { Reminder } from '../types.ts';

// A payment's `nextNotificationAt` is WHEN THE ALERT FIRES (due date minus
// notifyTimeBeforeMinutes), not the due date itself - using it as if it were
// the due date makes urgency/ordering wrong whenever "remind me before" is
// more than a few minutes. These helpers derive the actual due date instead.
//
// El Calendario de Pagos ahora es la única sección para pagos Y recordatorios
// simples (isPayment true/false sobre el mismo Reminder - ver types.ts), así
// que estos helpers no distinguen entre ambos: cualquier entrada activa tiene
// una "fecha de vencimiento" relevante, tenga o no monto.

// The relevant due date "right now", independent of any calendar month being
// viewed: a one-time entry's exact date; a monthly recurring entry's
// day-of-month projected onto the current month (clamped to the month's
// length, e.g. day 31 in February); a daily entry is always "due today"; a
// weekly entry is its next matching weekday (today counts if it matches).
export const getCurrentPaymentDueDate = (reminder: Reminder): Date | null => {
    if (reminder.type === 'one_time') {
        if (!reminder.specificDate) return null;
        const [y, m, d] = reminder.specificDate.split('-').map(Number);
        return new Date(y, m - 1, d);
    }
    if (reminder.frequency === 'monthly') {
        const now = new Date();
        const day = reminder.recurringDays?.[0] || 1;
        const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        return new Date(now.getFullYear(), now.getMonth(), Math.min(day, daysInMonth));
    }
    if (reminder.frequency === 'daily') {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    if (reminder.frequency === 'weekly') {
        const now = new Date();
        const days = reminder.recurringDays || [];
        for (let i = 0; i < 7; i++) {
            const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
            if (days.includes(candidate.getDay())) return candidate;
        }
        return null;
    }
    return null;
};

// Projects a payment's due date onto a specific calendar month, for the
// month-grid view: a one-time payment only appears in its exact month; a
// monthly recurring payment re-projects onto every month shown.
export const getPaymentDueDateInMonth = (reminder: Reminder, year: number, month: number): Date | null => {
    if (reminder.type === 'one_time') {
        if (!reminder.specificDate) return null;
        const [y, m, d] = reminder.specificDate.split('-').map(Number);
        return y === year && m - 1 === month ? new Date(y, m - 1, d) : null;
    }
    if (reminder.frequency === 'monthly') {
        const day = reminder.recurringDays?.[0] || 1;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        return new Date(year, month, Math.min(day, daysInMonth));
    }
    return null;
};

// Every occurrence of a reminder within a given month, para pintar el grid del
// calendario: a diferencia de getPaymentDueDateInMonth (una sola fecha, pensada
// para pagos mensuales/únicos), un recordatorio diario ocurre todos los días del
// mes y uno semanal en cada día de la semana que coincida - de ahí que esta
// devuelva un arreglo en vez de una sola fecha.
export const getDueDatesInMonth = (reminder: Reminder, year: number, month: number): Date[] => {
    if (reminder.type === 'one_time' || reminder.frequency === 'monthly') {
        const single = getPaymentDueDateInMonth(reminder, year, month);
        return single ? [single] : [];
    }
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    if (reminder.frequency === 'daily') {
        return Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1));
    }
    if (reminder.frequency === 'weekly') {
        const days = reminder.recurringDays || [];
        const dates: Date[] = [];
        for (let d = 1; d <= daysInMonth; d++) {
            const date = new Date(year, month, d);
            if (days.includes(date.getDay())) dates.push(date);
        }
        return dates;
    }
    return [];
};

export type PaymentUrgency = 'paid' | 'overdue' | 'soon' | 'future';

export const getPaymentUrgency = (reminder: Reminder, due: Date): PaymentUrgency => {
    if (reminder.isPaid) return 'paid';
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    if (due < startOfToday) return 'overdue';
    const diffDays = Math.round((due.getTime() - startOfToday.getTime()) / (24 * 60 * 60 * 1000));
    return diffDays <= 3 ? 'soon' : 'future';
};

// Cualquier entrada activa y sin completar del calendario (pago o recordatorio
// simple) que esté vencida o por vencer - usada para el badge/toast de
// "urgente" en Layout.tsx, que ya no distingue entre ambos tipos.
export const isCalendarEntryUrgent = (reminder: Reminder): boolean => {
    if (reminder.isPaid || !reminder.isActive) return false;
    const due = getCurrentPaymentDueDate(reminder);
    if (!due) return false;
    const urgency = getPaymentUrgency(reminder, due);
    return urgency === 'overdue' || urgency === 'soon';
};
