import {useFamilyCalendar,FamilyCareBadge} from './family-calendar.tsx';
import {InputControl, SelectControl, TextareaControl} from './form-controls.tsx';
import {formatBillingMoney} from './billing-format.ts';
import {LoadingState} from './loading.tsx';
import { ReminderCard } from './reminder-card.tsx';
import { Button, CardGrid, EmptyState } from './ui.tsx';
import { Table } from './data-table.tsx';
import { PageToolbar, ToolbarAction, ViewSwitcher, SectionFilters } from './page-toolbar.tsx';
import { RefreshCw } from 'lucide-react';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Reminder } from '../server/reminders.ts';
import type { CalendarSummary, ConnectionStatus } from '../server/google-calendar.ts';
import { request, pendingKey } from './api.ts';
import { MonthCalendar, MonthNavigation, CalendarLayout, EventTypeLabel, CalendarAgendaHeader, EventTypeFilter } from './month-calendar.tsx';
import { bogotaDay, eventTime, eventsInMonth, eventsOnDay, shiftDay, timeInput } from './reminder-dates.ts';
import { eventTypes, eventType, type EventKind } from '../shared/event-types.ts';
import { demoReminders, type DisplayReminder } from './reminder-demo.ts';


interface Snapshot { events: Reminder[]; google: ConnectionStatus }
interface Draft { id?: string; version?: number; title: string; notes: string; location: string; start: string; end: string; allDay: boolean; kind?: EventKind }
export function Reminders({ page, api = request, initialMonth, initialDay, onBusy, initialView, toolbarActions, onOpenBilling }: { page: string; api?: typeof request; initialMonth?: string; initialDay?:string; onBusy?: (busy: boolean) => void; initialView?: 'calendar' | 'table'; toolbarActions?: ReactNode; onOpenBilling?:()=>void }) {
  const healthKind = page === 'Citas médicas' ? 'medical' : page === 'Exámenes' ? 'exam' : undefined;
  const healthAction = healthKind === 'exam' ? 'Nuevo examen' : 'Nueva cita';
  const [month, setMonth] = useState(initialMonth ?? bogotaDay().slice(0, 7));
  const family=useFamilyCalendar(month,page==='Calendario',api);
  const [day, setDay] = useState('');
  const [view, setView] = useState<'calendar' | 'table'>(initialView ?? (page === 'Calendario' ? 'calendar' : 'table'));
  useEffect(() => { setDay(''); setKinds([]); setGoogleOnly(false); setView(initialView ?? (page === 'Calendario' ? 'calendar' : 'table')); }, [page, initialView]);
  useEffect(()=>{if(initialDay){setMonth(initialDay.slice(0,7));setDay(initialDay);setView('calendar');}},[initialDay,page]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [googleEvents, setGoogleEvents] = useState<Reminder[]>([]);
  const [calendars, setCalendars] = useState<CalendarSummary[]>([]);
  const [calendar, setCalendar] = useState('primary');
  const [googleOnly, setGoogleOnly] = useState(false);
  const [kinds, setKinds] = useState<EventKind[]>([]);
  const showExamples = !healthKind && page !== 'Mis eventos' && page !== 'Archivados' && page !== 'Configuración';
  const [loading, setLoading] = useState(true), [googleLoading, setGoogleLoading] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [googleError, setGoogleError] = useState('');
  const [notice, setNotice] = useState(''), [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [clientId, setClientId] = useState(''), [clientSecret, setClientSecret] = useState('');
  const epoch = useRef(0);
  async function refresh() { const fresh = await api<Snapshot>('/reminders'); setSnapshot(fresh); return fresh; }
  useEffect(() => {
    let current = true;
    api<Snapshot>('/reminders').then(fresh => { if (current) setSnapshot(fresh); }).catch(error => { if (current) setError(error.message); }).finally(() => { if (current) setLoading(false); });
    if (new URLSearchParams(window.location.search).get('calendar') === 'error') setError('No se completó la autorización de Google. Revisa el cliente, acepta los permisos de lectura y vuelve a conectar.');
    return () => { current = false; };
  }, [api]);
  useEffect(() => {
    let current = true; const requestEpoch = ++epoch.current;
    setGoogleEvents([]); setGoogleError('');
    if (healthKind || !snapshot?.google.connected) { setCalendars([]); setGoogleLoading(false); return; }
    setGoogleLoading(true);
    Promise.all([api<{ events: Reminder[] }>('/google/events?month=' + month + '&calendar=' + encodeURIComponent(calendar)), api<{ calendars: CalendarSummary[] }>('/google/calendars')])
      .then(([result, list]) => { if (current && requestEpoch === epoch.current) { setGoogleEvents(result.events); setCalendars(list.calendars); } })
      .catch(error => { if (current && requestEpoch === epoch.current) setGoogleError(error.message); })
      .finally(() => { if (current && requestEpoch === epoch.current) setGoogleLoading(false); });
    return () => { current = false; };
  }, [api, snapshot?.google.connected, month, calendar, revision, healthKind]);
  async function work(action: () => Promise<void>) {
    setBusy(true); onBusy?.(true); setError(''); setNotice('');
    try { await action(); } catch (error) { setError(error instanceof Error ? error.message : 'No se pudo completar la operación.'); }
    finally { setBusy(false); onBusy?.(false); }
  }
  function newEvent(date?: string) {
    const selected = date || day || (bogotaDay().startsWith(month) ? bogotaDay() : month + '-01');
    setGoogleOnly(false); setKinds([]); setDay(selected); setMonth(selected.slice(0, 7));
    setDraft({ title: '', notes: '', location: '', allDay: false, kind: healthKind ?? (page === 'Pago de facturas' ? 'bill' : 'event'), start: selected + 'T09:00', end: selected + 'T10:00' }); setNotice('');
  }
  function edit(event: Reminder) { setDraft({ ...event, start: event.allDay ? event.start : timeInput(event.start), end: event.allDay ? shiftDay(event.end, -1) : timeInput(event.end) }); setNotice(''); }
  function save(event: FormEvent) {
    event.preventDefault(); if (!draft) return;
    void work(async () => {
      const body = { title: draft.title, notes: draft.notes, location: draft.location, allDay: draft.allDay, kind: draft.kind ?? 'event', start: draft.allDay ? draft.start : draft.start + ':00-05:00', end: draft.allDay ? shiftDay(draft.end, 1) : draft.end + ':00-05:00' };
      if (draft.id) await api('/reminders/' + draft.id, { ...body, version: draft.version, archived: false }, 'PATCH');
      else {
        const pending = pendingKey('/reminders', body);
        await api('/reminders', { ...body, idempotencyKey: pending.key });
        await refresh(); pending.complete();
      }
      if (draft.id) await refresh();
      setDraft(null); setNotice(healthKind === 'exam' ? 'Examen guardado en Salud y Calendario.' : healthKind === 'medical' ? 'Cita guardada en Salud y Calendario.' : 'Evento guardado en CodosBrain.');
    });
  }
  function changeMonth(next: string) { setMonth(next); setDay(''); }
  const active = (snapshot?.events ?? []).filter(event => !event.archived);
  const candidates: DisplayReminder[] = page === 'Archivados' ? (snapshot?.events ?? []).filter(event => event.archived) : [...active, ...googleEvents, ...(showExamples ? demoReminders(month) : [])];
  const all = candidates.filter(event => (page !== 'Pago de facturas' || event.kind === 'bill') && (!googleOnly || event.source === 'google') && (page === 'Pago de facturas' || !kinds.length || kinds.includes(event.kind ?? 'event'))).sort((a, b) => Date.parse(a.allDay ? a.start + 'T00:00:00-05:00' : a.start) - Date.parse(b.allDay ? b.start + 'T00:00:00-05:00' : b.start));
  const monthEvents = eventsInMonth(page === 'Mis eventos' ? all.filter(event => event.source === 'local') : all, month);
  const shown: DisplayReminder[] = view === 'calendar' && day ? eventsOnDay(monthEvents, day) : monthEvents;
  const eventActions = (event: DisplayReminder) => event.managedBy ? (onOpenBilling ? <Button variant="ghost" size="sm" onClick={onOpenBilling}>Ver servicio</Button> : <small>Gestionar en Suscripciones y facturas</small>) : !event.managedBy && !event.demo && event.source === 'local' && <div className="reminder-actions">{!event.archived && <Button className="secondary" disabled={busy} onClick={() => edit(event)}>Editar</Button>}<Button className="secondary" disabled={busy} onClick={() => void work(async () => { await api('/reminders/' + event.id, { ...event, archived: !event.archived }, 'PATCH'); await refresh(); setNotice(event.archived ? 'Evento restaurado.' : 'Evento archivado. Puedes restaurarlo en Calendario → Archivados.'); })}>{event.archived ? 'Restaurar' : 'Archivar'}</Button></div>;
  const editor = draft ? <form className="panel reminder-form" onSubmit={save}>
      <PageToolbar label={healthKind ? page : 'Evento'} context={healthKind ? undefined : draft.id ? 'Editar evento' : 'Nuevo evento'}><Button variant="ghost" type="button" disabled={busy} onClick={() => setDraft(null)}>Volver</Button></PageToolbar>
      <h3>{healthKind ? (draft.id ? (healthKind === 'exam' ? 'Editar examen' : 'Editar cita') : healthAction) : draft.kind === 'bill' ? (draft.id ? 'Editar pago' : 'Nuevo pago') : draft.id ? 'Editar evento propio' : 'Nuevo evento propio'}</h3>
      <label>Título<InputControl autoFocus required maxLength={200} value={draft.title} disabled={busy} onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
      {!healthKind && <label>Tipo de evento<SelectControl value={draft.kind ?? 'event'} disabled={busy} onChange={e => setDraft({ ...draft, kind: e.target.value as EventKind })}>{Object.entries(eventTypes).map(([value, type]) => <option value={value} key={value}>{type.label}</option>)}</SelectControl></label>}
      <label className="reminder-check"><InputControl type="checkbox" checked={draft.allDay} disabled={busy} onChange={e => setDraft({ ...draft, allDay: e.target.checked, start: e.target.checked ? draft.start.slice(0, 10) : draft.start + 'T09:00', end: e.target.checked ? draft.end.slice(0, 10) : draft.end + 'T10:00' })} />Todo el día</label>
      <div className="reminder-form-dates"><label>Inicio<InputControl type={draft.allDay ? 'date' : 'datetime-local'} required value={draft.start} disabled={busy} onChange={e => setDraft({ ...draft, start: e.target.value })} /></label>
        <label>{draft.allDay ? 'Último día' : 'Fin'}<InputControl type={draft.allDay ? 'date' : 'datetime-local'} required min={draft.start} value={draft.end} disabled={busy} onChange={e => setDraft({ ...draft, end: e.target.value })} /></label></div>
      <label>Lugar<InputControl maxLength={300} value={draft.location} disabled={busy} onChange={e => setDraft({ ...draft, location: e.target.value })} /></label>
      <label>{healthKind === 'exam' ? 'Notas y resultados' : 'Notas'}<TextareaControl maxLength={4000} rows={3} value={draft.notes} disabled={busy} onChange={e => setDraft({ ...draft, notes: e.target.value })} /></label>
      <div className="reminder-actions"><Button disabled={busy}>{busy ? 'Guardando…' : healthKind === 'exam' ? 'Guardar examen' : healthKind === 'medical' ? 'Guardar cita' : draft.kind === 'bill' ? 'Guardar pago' : 'Guardar evento'}</Button><Button type="button" className="secondary" disabled={busy} onClick={() => setDraft(null)}>Cancelar</Button></div>
    </form> : null;
  if (healthKind) {
    const records = all.filter(event => event.source === 'local' && event.kind === healthKind);
    return <section className="reminders" aria-label={page}>
      <PageToolbar label={page}><Button disabled={!snapshot || busy || !!draft} onClick={() => newEvent(bogotaDay())}>{healthAction}</Button></PageToolbar>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}
      {editor}
      {loading ? <LoadingState label="Cargando salud…"/> : !snapshot ? <Button onClick={() => void work(async () => { await refresh(); })} disabled={busy}>Reintentar carga</Button>
        : records.length ? <CardGrid>{records.map(event => <ReminderCard key={event.id} event={event}>{eventActions(event)}</ReminderCard>)}</CardGrid>
        : !draft && <EmptyState title={healthKind === 'exam' ? 'Aún no tienes exámenes' : 'Aún no tienes citas médicas'}/>}
    </section>;
  }
  return <section className="reminders" aria-label="Calendario">
    {error && <p role="alert" className="error">{error}</p>}
    {notice && <p role="status" className="notice">{notice}</p>}
    {googleError && <p role="alert" className="error">{googleError} Se muestran únicamente los eventos propios.</p>}

    {!loading && !snapshot && <Button className="secondary" disabled={busy} onClick={() => void work(async () => { await refresh(); })}>Reintentar carga</Button>}
    {page === 'Configuración' ? <section className="panel google-setup"><PageToolbar label="Configuración de calendario" context="Google Calendar" />
      <h3>Tu Google Calendar, aquí</h3><p>Consulta un calendario de tu cuenta junto a tus eventos propios. CodosBrain solicita permisos para leer calendarios y eventos.</p>
      {snapshot?.google.connected ? <><p className="notice">Conexión activa. Selecciona el calendario que quieres consultar en la agenda.</p><Button className="secondary" disabled={busy} onClick={() => void work(async () => { await api('/google/disconnect', {}); epoch.current++; setGoogleEvents([]); setCalendar('primary'); await refresh(); setNotice('Google desconectado de este equipo. Tus eventos propios siguen guardados.'); })}>Desconectar este equipo</Button>
        <p className="muted">Esto detiene las consultas y descarta el acceso activo en CodosBrain. Para retirar también el permiso de tu cuenta, usa las conexiones de terceros en tu cuenta de Google.</p></> : <>
        <ol className="google-steps"><li>En <a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noreferrer">Google Cloud</a>, crea o selecciona un proyecto y habilita Google Calendar API.</li><li>Configura Google Auth Platform: nombre CodosBrain, tu correo y audiencia. Si está en modo de prueba, añade tu correo como usuario de prueba.</li><li>En producción, crea un cliente OAuth de tipo <strong>Aplicación web</strong> y registra el origen de esta app con /api/google/callback como URI de redirección. Configura el ID y secreto en Render o aquí. En local puedes usar un cliente de escritorio.</li><li>Guarda la configuración y pulsa Conectar con Google. Elige tu cuenta y acepta los dos permisos de lectura.</li></ol>
        <p className="muted">La conexión de Google en Codex es independiente. No necesitas una clave de OpenAI.</p>
        {!snapshot?.google.configured && <form onSubmit={event => { event.preventDefault(); void work(async () => { await api('/google/configure', { clientId, clientSecret }); setClientSecret(''); await refresh(); setNotice('Configuración guardada. Ya puedes conectar tu cuenta.'); }); }}>
          <label>ID de cliente OAuth<InputControl required value={clientId} autoComplete="off" disabled={busy} onChange={e => setClientId(e.target.value)} placeholder="…apps.googleusercontent.com" /></label>
          <label>Secreto del cliente OAuth<InputControl type="password" required value={clientSecret} autoComplete="off" disabled={busy} onChange={e => setClientSecret(e.target.value)} /></label>
          <p className="muted">El cliente y los permisos de acceso se guardan en la base local, sin cifrado de aplicación. No se incluyen en las respuestas de eventos.</p>
          <Button disabled={busy || !snapshot}>Guardar configuración</Button>
        </form>}
        {snapshot?.google.configured && <div className="reminder-actions"><Button disabled={busy} onClick={() => void work(async () => { const flow = await api<{ url: string }>('/google/connect', {}); window.location.assign(flow.url); })}>Conectar con Google</Button><Button className="secondary" disabled={busy} onClick={() => setSnapshot({ ...snapshot, google: { configured: false, connected: false } })}>Cambiar cliente OAuth</Button></div>}
      </>}
      <p className="muted">Los eventos de Google se consultan al abrir esta sección, cambiar de mes o pulsar Actualizar agenda. No se guardan copias de ellos en la base local.</p>
    </section> : <>
      {<div className="reminder-toolbar">
        <PageToolbar label={page} context={<MonthNavigation month={month} onChange={changeMonth} onToday={setDay} disabled={busy}><Button onClick={() => newEvent()} disabled={busy || !snapshot || !!draft}>{page === 'Pago de facturas' ? 'Nuevo pago' : 'Crear evento'}</Button></MonthNavigation>}>{toolbarActions}<ViewSwitcher label="Vista de contenido" value={view} onChange={next => { setView(next); setDay(''); }} options={[{ value: 'table', label: 'Tabla' }, { value: 'calendar', label: 'Calendario' }]} /><ToolbarAction label="Actualizar agenda" icon={<RefreshCw />} disabled={busy || googleLoading} onClick={() => void work(async () => { await refresh(); setRevision(value => value + 1); })} /></PageToolbar>

      </div>}
      <SectionFilters label="Filtros del calendario"><div className="reminder-filters">
          <EventTypeFilter selected={kinds} onChange={setKinds} disabled={busy} only={page === 'Pago de facturas' ? 'bill' : undefined}
            googleOnly={googleOnly} onGoogleChange={page !== 'Mis eventos' && page !== 'Archivados' ? setGoogleOnly : undefined} />
          {snapshot?.google.connected && page !== 'Mis eventos' && <label>Calendario de Google<SelectControl value={calendar} disabled={busy || googleLoading} onChange={e => setCalendar(e.target.value)}><option value="primary">Mi calendario principal</option>{calendars.filter(row => !row.primary).map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</SelectControl></label>}

        </div></SectionFilters>
      <div className="calendar-sync-status" role="status">{googleLoading?'Consultando Google Calendar…':''}</div>
      {view !== 'calendar' && editor}
      <CalendarLayout stacked={view !== 'calendar'} aside={
        <section className="reminder-agenda" aria-label="Lista de eventos"><CalendarAgendaHeader title={page === 'Archivados' ? 'Eventos archivados' : 'Agenda del mes'} day={view === 'calendar' ? day : undefined} onClear={() => setDay('')} />
          {loading&&<LoadingState label="Cargando agenda…"/>}
          {!loading && view === 'calendar' && (!shown.length ? <p className="muted">{day ? 'No hay eventos en este día.' : 'No hay eventos en este mes.'}</p> : shown.map(event => <ReminderCard key={event.id} event={event}>{eventActions(event)}</ReminderCard>))}
          {!loading && view !== 'calendar' && <Table emptyMessage={page === 'Archivados' ? 'No hay eventos archivados.' : 'No hay eventos en este mes.'} label={page === 'Pago de facturas' ? 'Pagos de facturas' : 'Eventos'} data={shown} rowKey={event => event.id} columns={[
            { key: 'title', header: page === 'Pago de facturas' ? 'Pago' : 'Evento', filter: 'text', value: event => event.title, render: event => <strong>{event.title}</strong> },
            { key: 'type', header: 'Tipo', filter: 'text', value: event => eventType(event.kind).label, render: event => <EventTypeLabel kind={event.kind} /> },
            { key: 'amount', header: 'Importe', value: event => event.amountCop ?? '', render: event => event.amountMinor ? formatBillingMoney(event.amountMinor,event.currency??'COP') : event.amountCop ? new Intl.NumberFormat('es-CO').format(BigInt(event.amountCop)) : '—' },
            { key: 'date', header: 'Fecha y hora', filter: 'date', value: event => event.allDay ? event.start.slice(0, 10) : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(event.start)), render: event => eventTime(event) },
            { key: 'source', header: 'Origen', filter: 'text', value: event => event.demo ? '' : event.source === 'google' ? 'Google · solo lectura' : 'CodosBrain', render: event => event.demo ? '—' : event.source === 'google' ? 'Google · solo lectura' : 'CodosBrain' },
            { key: 'details', header: 'Detalles', filter: 'text', value: event => `${event.notes} ${event.location}`, render: event => (event.notes || event.location) && <details><summary>Ver detalles</summary>{event.location && <p>{event.location}</p>}{event.notes && <p>{event.notes}</p>}</details> },
            { key: 'actions', header: 'Acciones', render: eventActions },
          ]} />}
        </section>
      }>
        {view === 'calendar' && (editor || <MonthCalendar dayFooter={key=><FamilyCareBadge items={family.items.filter(item=>item.date===key)}/>} month={month} selectedDay={day} disabled={busy} onSelectDay={key => setDay(day === key ? '' : key)} onCreateDay={snapshot && page !== 'Archivados' ? newEvent : undefined}
          itemsForDay={key => eventsOnDay(monthEvents, key).map(row => ({ id: row.id, title: row.title, typeLabel: eventType(row.kind).label, color: eventType(row.kind).color }))} />)}
      </CalendarLayout>
    </>}
    {family.error&&<p role="status">{family.error}</p>}
    <p className="reminder-footnote">Hora de Bogotá · UTC−5</p>
  </section>;
}


