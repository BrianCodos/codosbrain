import { categorySwatches } from '../../design-system.ts';
import { Table } from '../../data-table.tsx';
import { bogotaDay } from '../../reminder-dates.ts';
import React, { useMemo, useState } from 'react';
import { MoneySource, Reminder, CalendarCategory } from '../types.ts';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { useNotify } from '../contexts/NotificationContext.tsx';
import { PageHeader } from './ui/PageHeader.tsx';
import { Typography } from './ui/Typography.tsx';
import { Card } from './ui/Card.tsx';
import { Button } from './ui/Button.tsx';
import { FormPage } from './ui/FormPage.tsx';
import { Input } from './ui/Input.tsx';
import { Select } from './ui/Select.tsx';
import { Badge } from './ui/Badge.tsx';
import { LoadingView } from './ui/LoadingView.tsx';
import { ShareReminderModal } from './modals/ShareReminderModal.tsx';
import { dateKey } from '../utils/calendarGrid.ts';
import { MonthCalendar, MonthNavigation, CalendarLayout, EventTypeLabel, CalendarAgendaHeader } from '../../month-calendar.tsx';
import { eventType } from '../../../shared/event-types.ts';
import { getCurrentPaymentDueDate, getDueDatesInMonth, getPaymentUrgency, PaymentUrgency } from '../utils/paymentDueDate.ts';
import { formatCurrency } from '../utils/format.ts';
import { Plus, CheckCircle, Trash2, Wallet, CalendarClock, Bell, Tag, Pencil, Share2, Repeat, Link2 } from 'lucide-react';

interface PaymentCalendarViewProps {
    toolbarActions?: React.ReactNode;
    api: {
      reminders: Reminder[]; categories: CalendarCategory[];
      addReminder: (input: Partial<Reminder>) => Promise<void>;
      updateReminder: (id: string, input: Partial<Reminder>) => Promise<void>;
      deleteReminder: (id: string) => Promise<void>;
      shareReminder: (id: string, permission: 'view' | 'edit') => Promise<void>;
      unshareReminder: (id: string) => Promise<void>;
      addCategory: (name: string, color: string) => Promise<string>;
      updateCategory: (id: string, name: string, color: string) => Promise<void>;
      deleteCategory: (id: string) => Promise<void>;
    };

    moneySources: MoneySource[];
}

const WEEKDAYS = [
    { val: 1, label: 'Lu' }, { val: 2, label: 'Ma' }, { val: 3, label: 'Mi' },
    { val: 4, label: 'Ju' }, { val: 5, label: 'Vi' }, { val: 6, label: 'Sá' }, { val: 0, label: 'Do' },
];

// Cuando la entrada tiene monto (pago), la alerta es relativa a la fecha de
// vencimiento (días antes); un recordatorio simple, sin fecha límite de pago,
// usa alertas relativas a la hora exacta - mismos valores que RemindersView.tsx
// usaba antes de fusionarse con este calendario.
const PAYMENT_NOTIFY_OPTIONS = [
    { val: 0, label: 'El mismo día' },
    { val: 60, label: '1 hora antes' },
    { val: 1440, label: '1 día antes' },
    { val: 4320, label: '3 días antes' },
    { val: 10080, label: '1 semana antes' },
];
const REMINDER_NOTIFY_OPTIONS = [
    { val: 0, label: 'A la hora exacta' },
    { val: 15, label: '15 minutos antes' },
    { val: 30, label: '30 minutos antes' },
    { val: 60, label: '1 hora antes' },
    { val: 120, label: '2 horas antes' },
    { val: 1440, label: '1 día antes' },
];

const badgeColorByUrgency: Record<PaymentUrgency, 'emerald' | 'rose' | 'amber' | 'slate'> = {
    paid: 'emerald',
    overdue: 'rose',
    soon: 'amber',
    future: 'slate',
};

const CATEGORY_COLORS = categorySwatches;

interface PaymentFormState {
    entryType: 'payment' | 'reminder';
    title: string;
    amount: string;
    frequency: 'one_time' | 'daily' | 'weekly' | 'monthly';
    dueDate: string;
    dueTime: string;
    dayOfMonth: number;
    recurringDays: number[];
    notifyTimeBeforeMinutes: number;
    moneySourceId: string;
    categoryId: string;
}

const emptyForm = (): PaymentFormState => ({
    entryType: 'payment',
    title: '',
    amount: '',
    frequency: 'one_time',
    dueDate: new Date().toISOString().split('T')[0],
    dueTime: '08:00',
    dayOfMonth: new Date().getDate(),
    recurringDays: [],
    notifyTimeBeforeMinutes: 1440,
    moneySourceId: '',
    categoryId: '',
});

interface CategoryFormState {
    name: string;
    color: string;
}

const emptyCategoryForm = (): CategoryFormState => ({ name: '', color: CATEGORY_COLORS[0] });

// Formatea la recurrencia de un recordatorio diario/semanal para el panel de
// "Próximos" - estos no tienen una única "fecha de vencimiento" proyectable
// (a diferencia de un pago único o mensual), así que se describen en texto,
// igual que hacía RemindersView.tsx antes de fusionarse en este calendario.
const formatRecurrenceText = (reminder: Reminder): string => {
    if (reminder.frequency === 'daily') {
        return `Todos los días a las ${reminder.recurringTime}`;
    }
    if (reminder.frequency === 'weekly') {
        const daysText = reminder.recurringDays?.map(d => WEEKDAYS.find(wd => wd.val === d)?.label).join(', ');
        return `Cada ${daysText} a las ${reminder.recurringTime}`;
    }
    return '';
};

export const PaymentCalendarView: React.FC<PaymentCalendarViewProps> = ({ moneySources, api, toolbarActions }) => {
    const { reminders, addReminder, updateReminder, deleteReminder, shareReminder, unshareReminder } = api; const loading = false;
    const { categories, addCategory, updateCategory, deleteCategory } = api;
    const { confirm } = useConfirm();
    const { success: notifySuccess, error: notifyError } = useNotify();

    const today = new Date(bogotaDay() + 'T12:00:00');
    const [selectedDay, setSelectedDay] = useState('');
    const [viewYear, setViewYear] = useState(today.getFullYear());
    const [viewMonth, setViewMonth] = useState(today.getMonth());

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState<Reminder | null>(null);
    const [form, setForm] = useState<PaymentFormState>(emptyForm());
    const [formError, setFormError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const [showInlineCategoryForm, setShowInlineCategoryForm] = useState(false);
    const [inlineCategoryForm, setInlineCategoryForm] = useState<CategoryFormState>(emptyCategoryForm());
    const [creatingInlineCategory, setCreatingInlineCategory] = useState(false);

    const [isManagingCategories, setIsManagingCategories] = useState(false);
    const [editingCategory, setEditingCategory] = useState<CalendarCategory | null>(null);
    const [categoryForm, setCategoryForm] = useState<CategoryFormState>(emptyCategoryForm());
    const [savingCategory, setSavingCategory] = useState(false);

    const [categoryFilter, setCategoryFilter] = useState<string>('all');
    const [panelTab, setPanelTab] = useState<'proximos' | 'calendarios' | 'compartidos'>('proximos');
    const [sharingEntry, setSharingEntry] = useState<Reminder | null>(null);

    const categoryById = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);

    const events = useMemo(() => reminders.filter(r => r.isActive), [reminders]);

    const monthKey = viewYear + '-' + String(viewMonth + 1).padStart(2, '0');
    const changeMonth = (key: string) => { setSelectedDay(''); setViewYear(Number(key.slice(0,4))); setViewMonth(Number(key.slice(5)) - 1); };

    const eventsByDay = useMemo(() => {
        const map = new Map<string, { reminder: Reminder; due: Date }[]>();
        for (const r of events) {
            for (const due of getDueDatesInMonth(r, viewYear, viewMonth)) {
                const key = dateKey(due);
                if (!map.has(key)) map.set(key, []);
                map.get(key)!.push({ reminder: r, due });
            }
        }
        return map;
    }, [events, viewYear, viewMonth]);

    const sortedUpcomingEntries = useMemo(() => {
        return reminders
            .filter(r => !r.isPaid && r.isActive)
            .map(r => ({ reminder: r, due: getCurrentPaymentDueDate(r) }))
            .sort((a, b) => {
                const at = a.due ? a.due.getTime() : new Date(a.reminder.nextNotificationAt).getTime();
                const bt = b.due ? b.due.getTime() : new Date(b.reminder.nextNotificationAt).getTime();
                return at - bt;
            });
    }, [reminders]);

    const upcomingEntries = useMemo(() => {
        const entries = selectedDay ? eventsByDay.get(selectedDay) ?? [] : sortedUpcomingEntries;
        const filtered = categoryFilter === 'all'
            ? entries
            : entries.filter(({ reminder }) => reminder.categoryId === categoryFilter);
        return filtered;
    }, [sortedUpcomingEntries, categoryFilter, selectedDay, eventsByDay]);

    // Tab "Calendarios" - todos los eventos activos agrupados por categoría
    // Con "Sin categoría" al final.
    const eventsGroupedByCategory = useMemo(() => {
        const groups: { key: string; category: CalendarCategory | null; events: Reminder[] }[] =
            categories.map(cat => ({ key: cat.id, category: cat, events: [] }));
        const uncategorized: Reminder[] = [];
        for (const r of events) {
            if (r.categoryId) {
                const group = groups.find(g => g.key === r.categoryId);
                if (group) { group.events.push(r); continue; }
            }
            uncategorized.push(r);
        }
        const nonEmptyGroups = groups.filter(g => g.events.length > 0);
        if (uncategorized.length > 0) {
            nonEmptyGroups.push({ key: '__none__', category: null, events: uncategorized });
        }
        return nonEmptyGroups;
    }, [events, categories]);

    // Tab "Compartidos" - eventos propios con un enlace público activo.
    const sharedEntries = useMemo(() => reminders.filter(r => r.sharedConfig?.isPublic), [reminders]);

    const resetInlineCategoryForm = () => {
        setShowInlineCategoryForm(false);
        setInlineCategoryForm(emptyCategoryForm());
    };

    const openCreateModal = (presetDate?: Date) => {
        setEditingEntry(null);
        setForm({
            ...emptyForm(),
            dueDate: presetDate ? dateKey(presetDate) : emptyForm().dueDate,
            dayOfMonth: presetDate ? presetDate.getDate() : emptyForm().dayOfMonth,
        });
        setFormError(null);
        resetInlineCategoryForm();
        setIsModalOpen(true);
    };

    const openEditModal = (reminder: Reminder) => {
        setEditingEntry(reminder);
        setForm({
            entryType: reminder.isPayment ? 'payment' : 'reminder',
            title: reminder.title,
            amount: reminder.amount !== undefined ? String(reminder.amount) : '',
            frequency: reminder.type === 'one_time' ? 'one_time' : (reminder.frequency || 'monthly'),
            dueDate: reminder.specificDate || emptyForm().dueDate,
            dueTime: reminder.specificTime || emptyForm().dueTime,
            dayOfMonth: reminder.recurringDays?.[0] || emptyForm().dayOfMonth,
            recurringDays: reminder.frequency === 'weekly' ? (reminder.recurringDays || []) : [],
            notifyTimeBeforeMinutes: reminder.notifyTimeBeforeMinutes,
            moneySourceId: reminder.moneySourceId || '',
            categoryId: reminder.categoryId || '',
        });
        setFormError(null);
        resetInlineCategoryForm();
        setIsModalOpen(true);
    };

    const handleCreateInlineCategory = async () => {
        if (!inlineCategoryForm.name.trim()) return;
        setCreatingInlineCategory(true);
        try {
            const newId = await addCategory(inlineCategoryForm.name.trim(), inlineCategoryForm.color);
            setForm(f => ({ ...f, categoryId: newId }));
            resetInlineCategoryForm();
            notifySuccess('Categoría creada.');
        } catch (err) {
            console.error('Error creando categoría:', err);
            notifyError('No se pudo crear la categoría. Intenta de nuevo.');
        } finally {
            setCreatingInlineCategory(false);
        }
    };

    const resetCategoryForm = () => {
        setEditingCategory(null);
        setCategoryForm(emptyCategoryForm());
    };

    const startEditCategory = (category: CalendarCategory) => {
        setEditingCategory(category);
        setCategoryForm({ name: category.name, color: category.color });
    };

    const handleSaveCategory = async () => {
        if (!categoryForm.name.trim()) return;
        setSavingCategory(true);
        try {
            if (editingCategory) {
                await updateCategory(editingCategory.id, categoryForm.name.trim(), categoryForm.color);
                notifySuccess('Categoría actualizada.');
            } else {
                await addCategory(categoryForm.name.trim(), categoryForm.color);
                notifySuccess('Categoría creada.');
            }
            resetCategoryForm();
        } catch (err) {
            console.error('Error guardando categoría:', err);
            notifyError('No se pudo guardar la categoría. Intenta de nuevo.');
        } finally {
            setSavingCategory(false);
        }
    };

    const handleDeleteCategory = async (category: CalendarCategory) => {
        const isConfirmed = await confirm({
            title: '¿Eliminar categoría?',
            message: `Se eliminará la categoría "${category.name}". Los pagos y recordatorios que la usaban quedarán sin categoría.`,
            confirmText: 'Eliminar',
            type: 'danger',
        });
        if (!isConfirmed) return;
        try {
            await deleteCategory(category.id);
            if (editingCategory?.id === category.id) resetCategoryForm();
            if (categoryFilter === category.id) setCategoryFilter('all');
            notifySuccess('Categoría eliminada.');
        } catch (err) {
            console.error('Error eliminando categoría:', err);
            notifyError('No se pudo eliminar la categoría. Intenta de nuevo.');
        }
    };

    const toggleWeekday = (day: number) => {
        setForm(f => ({
            ...f,
            recurringDays: f.recurringDays.includes(day) ? f.recurringDays.filter(d => d !== day) : [...f.recurringDays, day],
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);

        if (!form.title.trim()) { setFormError('El título es requerido.'); return; }
        if (form.entryType === 'payment' && (!form.amount || Number(form.amount) <= 0)) {
            setFormError('El monto es requerido para un pago.');
            return;
        }
        if (form.frequency === 'one_time' && !form.dueDate) { setFormError('La fecha es requerida.'); return; }
        if (form.entryType === 'reminder' && form.frequency === 'one_time' && !form.dueTime) { setFormError('La hora es requerida.'); return; }
        if (form.frequency === 'weekly' && form.recurringDays.length === 0) { setFormError('Debes seleccionar al menos un día de la semana.'); return; }

        const isRecurring = form.frequency !== 'one_time';

        const payload = {
            title: form.title.trim(),
            description: '',
            isPayment: form.entryType === 'payment',
            amount: form.entryType === 'payment' ? Number(form.amount) : undefined,
            moneySourceId: form.entryType === 'payment' ? (form.moneySourceId || undefined) : undefined,
            isPaid: editingEntry?.isPaid || false,
            type: (isRecurring ? 'recurring' : 'one_time') as Reminder['type'],
            specificDate: isRecurring ? undefined : form.dueDate,
            specificTime: isRecurring ? undefined : (form.entryType === 'payment' ? '08:00' : form.dueTime),
            frequency: form.frequency === 'one_time' ? undefined : form.frequency,
            recurringTime: isRecurring ? (form.entryType === 'payment' ? '08:00' : form.dueTime) : undefined,
            recurringDays: isRecurring
                ? (form.frequency === 'monthly' ? [form.dayOfMonth] : form.frequency === 'weekly' ? form.recurringDays : undefined)
                : undefined,
            notifyTimeBeforeMinutes: form.notifyTimeBeforeMinutes,
            categoryId: form.categoryId || undefined,
        };

        setSaving(true);
        try {
            if (editingEntry) {
                await updateReminder(editingEntry.id, { ...payload, isActive: editingEntry.isActive });
            } else {
                await addReminder(payload);
            }
            notifySuccess(editingEntry ? 'Guardado.' : (form.entryType === 'payment' ? 'Obligación guardada; no se ha debitado dinero.' : 'Recordatorio creado.'));
            setIsModalOpen(false);
        } catch (err) {
            console.error('Error guardando la entrada del calendario:', err);
            notifyError('No se pudo guardar. Intenta de nuevo.');
        } finally {
            setSaving(false);
        }
    };

    const handleToggleDone = async (reminder: Reminder) => {
        try {
            const nextIsPaid = !reminder.isPaid;
            await updateReminder(reminder.id, {
                title: reminder.title,
                description: reminder.description,
                isPayment: reminder.isPayment,
                amount: reminder.amount,
                moneySourceId: reminder.moneySourceId,
                isPaid: nextIsPaid,
                type: reminder.type,
                specificDate: reminder.specificDate,
                specificTime: reminder.specificTime,
                frequency: reminder.frequency,
                recurringTime: reminder.recurringTime,
                recurringDays: reminder.recurringDays,
                notifyTimeBeforeMinutes: reminder.notifyTimeBeforeMinutes,
                isActive: reminder.isActive,
            });
            setEditingEntry(prev => prev && prev.id === reminder.id ? { ...prev, isPaid: nextIsPaid } : prev);
            notifySuccess(nextIsPaid ? '¡Marcado como hecho!' : 'Marcado como pendiente.');
        } catch (err) {
            console.error('Error actualizando la entrada:', err);
            notifyError('No se pudo actualizar. Intenta de nuevo.');
        }
    };

    const handleDelete = async (reminder: Reminder) => {
        const isConfirmed = await confirm({
            title: '¿Eliminar del calendario?',
            message: `Se eliminará "${reminder.title}" del calendario.`,
            confirmText: 'Eliminar',
            type: 'danger',
        });
        if (!isConfirmed) return;
        try {
            await deleteReminder(reminder.id);
            setIsModalOpen(false);
            notifySuccess('Eliminado.');
        } catch (err) {
            console.error('Error eliminando la entrada:', err);
            notifyError('No se pudo eliminar. Intenta de nuevo.');
        }
    };

    const handleOpenShare = (reminder: Reminder) => {
        setSharingEntry(reminder);
        setIsModalOpen(false);
    };

    const getSourceName = (id?: string) => moneySources.find(ms => ms.id === id)?.name;

    const notifyOptions = form.entryType === 'payment' ? PAYMENT_NOTIFY_OPTIONS : REMINDER_NOTIFY_OPTIONS;

    if (isManagingCategories) {
        return (
            <FormPage
                icon={<Tag size={22} />}
                title="Categorías del Calendario"
                subtitle="Crea categorías con color para clasificar tus pagos y recordatorios"
                onBack={() => { setIsManagingCategories(false); resetCategoryForm(); }}
            >
                <div className="space-y-6">
                    {categories.length > 0 && (
                        <div className="space-y-2">
                            {categories.map(cat => (
                                <div
                                    key={cat.id}
                                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="h-4 w-4 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                                        <span className="text-sm font-medium text-slate-900 dark:text-white truncate">{cat.name}</span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            iconOnly
                                            icon={<Pencil size={14} />}
                                            onClick={() => startEditCategory(cat)}
                                            title="Editar"
                                        />
                                        <Button disabled
                                            type="button"
                                            variant="ghost"
                                            iconOnly
                                            icon={<Trash2 size={14} />}
                                            onClick={() => handleDeleteCategory(cat)}
                                            className="text-slate-400 hover:text-rose-500"
                                            title="Eliminar"
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className={`space-y-4 ${categories.length > 0 ? 'pt-4 border-t border-slate-100 dark:border-slate-800' : ''}`}>
                        <Typography variant="h3">{editingCategory ? 'Editar categoría' : 'Nueva categoría'}</Typography>
                        <Input
                            label="Nombre *"
                            placeholder="Ej: Hogar"
                            value={categoryForm.name}
                            onChange={(e) => setCategoryForm(f => ({ ...f, name: e.target.value }))}
                        />
                        <div>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Color</label>
                            <div className="flex flex-wrap gap-2">
                                {CATEGORY_COLORS.map(color => (
                                    <button
                                        key={color}
                                        type="button"
                                        onClick={() => setCategoryForm(f => ({ ...f, color }))}
                                        className={`w-8 h-8 rounded-full transition-transform ${categoryForm.color === color ? 'scale-110 ring-2 ring-offset-2 dark:ring-offset-slate-900 ring-slate-400' : 'hover:scale-105'}`}
                                        style={{ backgroundColor: color }}
                                    />
                                ))}
                            </div>
                        </div>
                        <div className="flex justify-end gap-3">
                            {editingCategory && (
                                <Button type="button" variant="ghost" onClick={resetCategoryForm}>Cancelar</Button>
                            )}
                            <Button
                                type="button"
                                isLoading={savingCategory}
                                disabled={!categoryForm.name.trim()}
                                onClick={handleSaveCategory}
                            >
                                {editingCategory ? 'Guardar Cambios' : 'Agregar'}
                            </Button>
                        </div>
                    </div>
                </div>
            </FormPage>
        );
    }

    if (sharingEntry) {
        const liveSharingEntry = reminders.find(r => r.id === sharingEntry.id) || sharingEntry;
        return (
            <ShareReminderModal
                reminder={liveSharingEntry}
                onClose={() => setSharingEntry(null)}
                onShare={shareReminder}
                onUnshare={unshareReminder}
            />
        );
    }

    if (isModalOpen) {
        return (
            <FormPage
                icon={<CalendarClock size={22} />}
                title={editingEntry ? 'Editar' : 'Nueva Entrada del Calendario'}
                subtitle="Registra un pago o un recordatorio simple"
                onBack={() => setIsModalOpen(false)}
            >
                <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-5">
                    {formError && (
                        <div className="lg:col-span-2 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-900/40 text-rose-700 dark:text-rose-400 text-sm p-3.5 rounded-xl">
                            {formError}
                        </div>
                    )}

                    {!editingEntry && (
                        <div className="lg:col-span-2 grid grid-cols-2 gap-3 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                            <button
                                type="button"
                                onClick={() => setForm(f => ({ ...f, entryType: 'payment' }))}
                                className={`py-2 text-sm font-medium rounded-lg transition ${form.entryType === 'payment'
                                    ? 'bg-emerald-500 text-white shadow-md'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                    }`}
                            >
                                Pago
                            </button>
                            <button
                                type="button"
                                onClick={() => setForm(f => ({ ...f, entryType: 'reminder' }))}
                                className={`py-2 text-sm font-medium rounded-lg transition ${form.entryType === 'reminder'
                                    ? 'bg-emerald-500 text-white shadow-md'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                    }`}
                            >
                                Recordatorio
                            </button>
                        </div>
                    )}

                    <Input
                        label={form.entryType === 'payment' ? 'Pagar a *' : 'Título *'}
                        placeholder={form.entryType === 'payment' ? 'Ej: Factura de internet' : 'Ej: Llamar al banco'}
                        value={form.title}
                        onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))}
                    />

                    {form.entryType === 'payment' && (
                        <Input
                            type="number"
                            label="Monto *"
                            placeholder="0.00"
                            value={form.amount}
                            onChange={(e) => setForm(f => ({ ...f, amount: e.target.value }))}
                            icon={<span className="font-bold text-slate-500">$</span>}
                        />
                    )}

                    <Select
                        label="Frecuencia"
                        value={form.frequency}
                        onChange={(e) => setForm(f => ({ ...f, frequency: e.target.value as PaymentFormState['frequency'], recurringDays: [] }))}
                    >
                        <option value="one_time">Fecha única</option>
                        {form.entryType === 'reminder' && <option disabled value="daily">Diario</option>}
                        {form.entryType === 'reminder' && <option disabled value="weekly">Semanal</option>}
                        <option disabled value="monthly">Mensual</option>
                    </Select>

                    {form.frequency === 'one_time' && (
                        <Input
                            type="date"
                            label="Fecha *"
                            value={form.dueDate}
                            onChange={(e) => setForm(f => ({ ...f, dueDate: e.target.value }))}
                        />
                    )}
                    {form.frequency === 'one_time' && form.entryType === 'reminder' && (
                        <Input
                            type="time"
                            label="Hora *"
                            value={form.dueTime}
                            onChange={(e) => setForm(f => ({ ...f, dueTime: e.target.value }))}
                        />
                    )}

                    {form.frequency === 'monthly' && (
                        <Select
                            label="Día del mes *"
                            value={form.dayOfMonth}
                            onChange={(e) => setForm(f => ({ ...f, dayOfMonth: parseInt(e.target.value) }))}
                        >
                            {Array.from({ length: 31 }, (_, idx) => idx + 1).map(day => (
                                <option key={day} value={day}>Día {day}</option>
                            ))}
                        </Select>
                    )}

                    {form.frequency === 'weekly' && (
                        <div className="lg:col-span-2">
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Días de la semana *</label>
                            <div className="flex flex-wrap gap-2">
                                {WEEKDAYS.map((day) => (
                                    <button
                                        key={day.val}
                                        type="button"
                                        onClick={() => toggleWeekday(day.val)}
                                        className={`w-9 h-9 rounded-lg font-medium text-xs border transition ${form.recurringDays.includes(day.val)
                                            ? 'bg-emerald-500 border-emerald-500 text-white'
                                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                            }`}
                                    >
                                        {day.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {(form.frequency === 'daily' || form.frequency === 'weekly') && (
                        <Input
                            type="time"
                            label="Hora *"
                            value={form.dueTime}
                            onChange={(e) => setForm(f => ({ ...f, dueTime: e.target.value }))}
                        />
                    )}

                    <Select
                        label="Avisos no disponibles en modo local"
                        disabled title="Notificaciones no disponibles en modo local" value={form.notifyTimeBeforeMinutes}
                        onChange={(e) => setForm(f => ({ ...f, notifyTimeBeforeMinutes: parseInt(e.target.value) }))}
                    >
                        {notifyOptions.map(opt => (
                            <option key={opt.val} value={opt.val}>{opt.label}</option>
                        ))}
                    </Select>

                    {form.entryType === 'payment' && (
                        <Select
                            label="Fuente de Pago (Opcional)"
                            value={form.moneySourceId}
                            onChange={(e) => setForm(f => ({ ...f, moneySourceId: e.target.value }))}
                            icon={<Wallet size={18} />}
                        >
                            <option value="">-- Seleccionar --</option>
                            {moneySources.map(source => (
                                <option key={source.id} value={source.id}>{source.name}</option>
                            ))}
                        </Select>
                    )}

                    <Select
                        label="Categoría (Opcional)"
                        value={form.categoryId}
                        onChange={(e) => {
                            const val = e.target.value;
                            if (val === '__new__') {
                                setShowInlineCategoryForm(true);
                            } else {
                                setForm(f => ({ ...f, categoryId: val }));
                            }
                        }}
                        icon={<Tag size={18} />}
                        className={form.entryType === 'payment' ? '' : 'lg:col-span-2'}
                    >
                        <option value="">Sin categoría</option>
                        {categories.map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                        <option value="__new__">+ Nueva categoría...</option>
                    </Select>

                    {showInlineCategoryForm && (
                        <div className="lg:col-span-2 p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                            <Input
                                label="Nombre de la categoría"
                                placeholder="Ej: Hogar"
                                value={inlineCategoryForm.name}
                                onChange={(e) => setInlineCategoryForm(f => ({ ...f, name: e.target.value }))}
                            />
                            <div>
                                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Color</label>
                                <div className="flex flex-wrap gap-2">
                                    {CATEGORY_COLORS.map(color => (
                                        <button disabled aria-label="No disponible en modo local"
                                            key={color}
                                            type="button"
                                            onClick={() => setInlineCategoryForm(f => ({ ...f, color }))}
                                            className={`w-7 h-7 rounded-full transition-transform ${inlineCategoryForm.color === color ? 'scale-110 ring-2 ring-offset-2 dark:ring-offset-slate-900 ring-slate-400' : 'hover:scale-105'}`}
                                            style={{ backgroundColor: color }}
                                        />
                                    ))}
                                </div>
                            </div>
                            <div className="flex justify-end gap-2">
                                <Button disabled type="button" variant="ghost" size="sm" onClick={resetInlineCategoryForm}>Cancelar</Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    isLoading={creatingInlineCategory}
                                    disabled={!inlineCategoryForm.name.trim()}
                                    onClick={handleCreateInlineCategory}
                                >
                                    Crear
                                </Button>
                            </div>
                        </div>
                    )}

                    <div className="lg:col-span-2 flex items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            {editingEntry && (
                                <>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        iconOnly
                                        icon={<Trash2 size={16} />}
                                        onClick={() => handleDelete(editingEntry)}
                                        className="text-slate-400 hover:text-rose-500"
                                        title="Eliminar"
                                    />
                                    <Button disabled
                                        type="button"
                                        variant="ghost"
                                        iconOnly
                                        icon={<Share2 size={16} />}
                                        onClick={() => handleOpenShare(editingEntry)}
                                        className={editingEntry.sharedConfig?.isPublic ? 'text-emerald-500' : 'text-slate-400 hover:text-emerald-500'}
                                        title="Compartir"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        icon={<CheckCircle size={16} />}
                                        onClick={() => handleToggleDone(editingEntry)}
                                        title="Solo cambia el estado; no realiza pagos"
                                    >
                                        {editingEntry.isPaid
                                            ? 'Marcar pendiente'
                                            : (editingEntry.isPayment ? 'Marcar pagado' : 'Marcar hecho')}
                                    </Button>
                                </>
                            )}
                        </div>
                        <div className="flex items-center gap-3">
                            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
                            <Button type="submit" isLoading={saving}>
                                {saving ? 'Guardando...' : editingEntry ? 'Guardar Cambios' : 'Crear'}
                            </Button>
                        </div>
                    </div>
                </form>
            </FormPage>
        );
    }

    return (
        <div className="h-full flex flex-col space-y-6">
            <PageHeader
                title="Calendario de Pagos"
                action={toolbarActions}
                context={<MonthNavigation month={monthKey} onChange={changeMonth} onToday={setSelectedDay}>
                    <Button onClick={() => openCreateModal(selectedDay ? new Date(selectedDay + 'T12:00:00') : undefined)} icon={<Plus size={18} />}>
                        Nuevo pago
                    </Button>
                </MonthNavigation>}
            />

            {loading ? (
                <LoadingView message="Cargando tu calendario..." className="min-h-[30vh]" />
            ) : (
                <CalendarLayout aside={
                    <Card className="flex flex-col overflow-hidden" padding="p-4 md:p-6">
                        <div className="flex items-center gap-2 mb-4 shrink-0">
                            <div className="flex-1 flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                                <button
                                    onClick={() => setPanelTab('proximos')}
                                    className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-lg transition-all ${panelTab === 'proximos'
                                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                        }`}
                                >
                                    Próximos
                                </button>
                                <button
                                    onClick={() => setPanelTab('calendarios')}
                                    className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-lg transition-all ${panelTab === 'calendarios'
                                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                        }`}
                                >
                                    Calendarios
                                </button>
                                <button
                                    disabled title="Compartir no está disponible en modo local"
                                    onClick={() => setPanelTab('compartidos')}
                                    className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1 ${panelTab === 'compartidos'
                                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                        }`}
                                >
                                    Compartidos
                                    {sharedEntries.length > 0 && (
                                        <span className="text-xs bg-emerald-500 text-white rounded-full h-4 w-4 flex items-center justify-center shrink-0">
                                            {sharedEntries.length}
                                        </span>
                                    )}
                                </button>
                            </div>
                            <button
                                onClick={() => setIsManagingCategories(true)}
                                className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                title="Administrar categorías"
                            >
                                <Tag size={16} />
                            </button>
                        </div>

                        <div className="flex-1 min-h-0 overflow-y-auto">
                            {panelTab === 'proximos' && (
                                <>
                                    {categories.length > 0 && (
                                        <div className="flex items-center gap-1.5 mb-4 overflow-x-auto pb-1 -mx-1 px-1">
                                            <button
                                                onClick={() => setCategoryFilter('all')}
                                                className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${categoryFilter === 'all'
                                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                                                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                                                    }`}
                                            >
                                                Todos
                                            </button>
                                            {categories.map(cat => (
                                                <button
                                                    key={cat.id}
                                                    onClick={() => setCategoryFilter(cat.id)}
                                                    className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${categoryFilter === cat.id
                                                        ? 'text-white border-transparent'
                                                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                                                        }`}
                                                    style={categoryFilter === cat.id ? { backgroundColor: cat.color } : undefined}
                                                >
                                                    <span
                                                        className="h-1.5 w-1.5 rounded-full shrink-0"
                                                        style={{ backgroundColor: categoryFilter === cat.id ? 'var(--color-on-primary)' : cat.color }}
                                                    />
                                                    {cat.name}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    <CalendarAgendaHeader title="Agenda de pagos" day={selectedDay} onClear={() => setSelectedDay('')} />
                                    <Table label="Agenda de pagos" data={upcomingEntries} rowKey={({ reminder, due }) => reminder.id + (due ? dateKey(due) : '')} emptyMessage="No hay pagos ni recordatorios para esta selección." columns={[
                                      { key: 'title', header: 'Evento', filter: 'text', value: row => row.reminder.title, render: row => <strong>{row.reminder.title}</strong> },
                                      { key: 'type', header: 'Tipo', filter: 'text', value: row => eventType(row.reminder.isPayment ? 'bill' : 'reminder').label, render: row => <EventTypeLabel kind={row.reminder.isPayment ? 'bill' : 'reminder'} /> },
                                      { key: 'date', header: 'Fecha', filter: 'date', value: row => row.due ? dateKey(row.due) : '', render: row => row.due ? row.due.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : formatRecurrenceText(row.reminder) },
                                      { key: 'amount', header: 'Importe', align: 'right', filter: 'number', value: row => row.reminder.amount ?? 0, render: row => row.reminder.amount !== undefined ? formatCurrency(row.reminder.amount) : '—' },
                                      { key: 'source', header: 'Cuenta', filter: 'text', value: row => getSourceName(row.reminder.moneySourceId) || '', render: row => getSourceName(row.reminder.moneySourceId) || '—' },
                                      { key: 'status', header: 'Estado', filter: 'text', value: row => row.reminder.isPaid ? 'Atendido' : 'Pendiente', render: row => <Badge color={row.reminder.isPaid ? 'emerald' : row.due ? badgeColorByUrgency[getPaymentUrgency(row.reminder, row.due)] : 'slate'}>{row.reminder.isPaid ? 'Atendido' : 'Pendiente'}</Badge> },
                                      { key: 'actions', header: 'Acciones', align: 'center', render: row => <Button variant="ghost" size="sm" onClick={() => openEditModal(row.reminder)}>Editar</Button> },
                                    ]} />
                                </>
                            )}

                            {panelTab === 'calendarios' && (
                                eventsGroupedByCategory.length === 0 ? (
                                    <p className="text-sm text-slate-400 dark:text-slate-500 py-8 text-center">No tienes pagos ni recordatorios activos.</p>
                                ) : (
                                    <div className="space-y-5">
                                        {eventsGroupedByCategory.map(group => (
                                            <div key={group.key}>
                                                <div className="flex items-center gap-2 mb-2">
                                                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: group.category?.color || 'var(--color-muted)' }} />
                                                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                        {group.category?.name || 'Sin categoría'}
                                                    </span>
                                                    <span className="text-xs text-slate-300 dark:text-slate-600">· {group.events.length}</span>
                                                </div>
                                                <div className="space-y-1.5">
                                                    {group.events.map(reminder => {
                                                        const isRecurring = reminder.type === 'recurring';
                                                        return (
                                                            <div
                                                                key={reminder.id}
                                                                className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-900 cursor-pointer transition-colors"
                                                                onClick={() => openEditModal(reminder)}
                                                            >
                                                                <div className="flex items-center gap-2 min-w-0">
                                                                    <span
                                                                        className={`shrink-0 ${isRecurring ? 'text-emerald-500' : 'text-slate-400'}`}
                                                                        title={isRecurring ? 'Recurrente' : 'Evento único'}
                                                                    >
                                                                        {isRecurring ? <Repeat size={14} /> : <CalendarClock size={14} />}
                                                                    </span>
                                                                    <span className="text-sm text-slate-700 dark:text-slate-300 truncate">{reminder.title}</span>
                                                                </div>
                                                                {reminder.amount !== undefined && (
                                                                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">{formatCurrency(reminder.amount)}</span>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )
                            )}

                            {panelTab === 'compartidos' && (
                                sharedEntries.length === 0 ? (
                                    <p className="text-sm text-slate-400 dark:text-slate-500 py-8 text-center">No has compartido ningún pago o recordatorio.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {sharedEntries.map(reminder => (
                                            <div
                                                key={reminder.id}
                                                className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-900 cursor-pointer transition-colors"
                                                onClick={() => openEditModal(reminder)}
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <Link2 size={14} className="text-emerald-500 shrink-0" />
                                                    <span className="text-sm font-medium text-slate-900 dark:text-white truncate">{reminder.title}</span>
                                                </div>
                                                <Badge size="sm" color={reminder.sharedConfig?.permission === 'edit' ? 'amber' : 'blue'}>
                                                    {reminder.sharedConfig?.permission === 'edit' ? 'Editar' : 'Ver'}
                                                </Badge>
                                            </div>
                                        ))}
                                    </div>
                                )
                            )}
                        </div>
                    </Card>
                }>
                    <MonthCalendar month={monthKey} selectedDay={selectedDay} onSelectDay={key => { setSelectedDay(selectedDay === key ? '' : key); setPanelTab('proximos'); }}
                      itemsForDay={key => (eventsByDay.get(key) ?? []).map(({ reminder, due }) => ({
                        id: reminder.id + dateKey(due), title: reminder.title,
                        typeLabel: eventType(reminder.isPayment ? 'bill' : 'reminder').label,
                        color: eventType(reminder.isPayment ? 'bill' : 'reminder').color,
                        completed: reminder.isPaid, onClick: () => openEditModal(reminder),
                      }))} />
                </CalendarLayout>
            )}
        </div>
    );
};
