import { useEffect, useState, type ReactNode } from 'react';
import { PageToolbar } from './page-toolbar.tsx';
import { Button, WorkspaceSplit, MetricCard } from './ui.tsx';
import { request, type State } from './api.ts';
import type { Reminder } from '../server/reminders.ts';
import { type FinanceData, money } from './finance-ui.tsx';
import type { Section } from './navigation.tsx';
import { bogotaDay, eventTime } from './reminder-dates.ts';
import { eventType } from '../shared/event-types.ts';
import { upcomingPreviewPayments } from './preview-payments.ts';
import { PaymentList } from './payment-list.tsx';

export function Overview({ state, finance, visible, onOpen, onChat, chat }: {
  chat?: ReactNode; onChat: () => void; state: State | null; finance: FinanceData | null; visible: boolean; onOpen: (section: Section, page: string) => void;
}) {
  const [events, setEvents] = useState<Reminder[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!visible) return;
    let current = true;
    request<{ events: Reminder[] }>('/reminders').then(data => { if (current) { setEvents(data.events); setError(''); } })
      .catch(e => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [visible]);
  const today = bogotaDay();
  const upcoming = [...(events ?? []), ...upcomingPreviewPayments(today)].filter(e => !e.archived && (e.allDay ? e.end > today : Date.parse(e.end) >= Date.now())).sort((a,b) => a.start.localeCompare(b.start));
  const bills = upcoming.filter(e => e.kind === 'bill');
  const obligations = (finance?.calendar ?? []).filter(e => !e.attended).sort((a,b) => a.date.localeCompare(b.date));
  const payments = [...bills.map(e=>({id:e.id,title:e.title,date:e.start.slice(0,10),amountCop:'amountCop' in e ? e.amountCop as string : undefined})), ...obligations.map(e=>({id:e.id,title:e.concept,date:e.date,amountCop:e.amountCop}))].sort((a,b)=>a.date.localeCompare(b.date)).slice(0,6);
  const open = (label: string, section: Section, page: string) => <Button variant="ghost" size="sm" onClick={() => onOpen(section, page)}>{label}</Button>;
  return <div className="overview">
    <PageToolbar label="Resumen" context="Tu día"><Button variant="secondary" onClick={onChat}>Abrir conversación</Button></PageToolbar>
    {error && <p role="alert">No se pudo actualizar la agenda: {error}</p>}
    <div className="overview-metrics"><MetricCard label="Próximos eventos" value={events ? upcoming.length : '—'} /><MetricCard label="Pagos pendientes" value={finance && events ? obligations.length + bills.length : '—'} /><MetricCard label="Memorias" value={state ? state.memories.length : '—'} /></div>
    <WorkspaceSplit label="Resumen de tu espacio" detail={<div className="overview-grid">
      <section className="panel"><h2>Información desde tus apps</h2><p>Consulta lo incorporado desde Gmail y los correos pendientes de revisión.</p>{open('Ver información', 'Mi espacio', 'Información')}{open('Gestionar conexiones', 'Configuración', 'Apps conectadas')}</section>
      <section className="panel"><h2>Próximos eventos y citas</h2>
        {!events ? <p>Cargando agenda…</p> : !upcoming.length ? <p>No hay eventos propios próximos.</p> : upcoming.slice(0,6).map(e => <div className="overview-item" key={e.id}><strong><i className="event-type-dot" style={{ background:eventType(e.kind).color }} />{e.title}</strong><small>{eventType(e.kind).label} · {eventTime(e)}</small></div>)}
        {open('Ver agenda', 'Calendario', 'Agenda')}
      </section>
      <section className="panel"><h2>Facturas y fechas por pagar</h2>
        <PaymentList items={payments} label="Facturas y fechas por pagar" />
        {events && finance && !bills.length && !obligations.length && <p>No hay vencimientos registrados pendientes.</p>}
        {open('Calendario de pagos', 'Mis finanzas', 'Calendario de pagos')}
      </section>
      <section className="panel"><h2>Mis finanzas</h2>{!finance ? <p>Cargando finanzas…</p> : <>
        <p>{finance.budgets.filter(b=>!b.archived).length} presupuestos activos · {finance.accounts.length} cuentas</p>
        <p>Gastos históricos: {state ? money(state.totalCop) : '—'}</p>
        <p>{finance.movements.length} movimientos · {finance.debts.length} deudas · {finance.investments.length} inversiones</p>
        {finance.budgets.filter(b=>!b.archived).slice(0,3).map(b=><div className="overview-item" key={b.id}><strong>{b.name}</strong><small>Disponible: {money(BigInt(b.limitCop)-BigInt(b.executedCop ?? b.spentCop ?? '0'))}</small></div>)}
      </>}{open('Ver resumen financiero', 'Mis finanzas', 'Resumen')}</section>
      <section className="panel"><h2>Memoria y actividad</h2><p>{state ? `${state.memories.length} memorias · ${state.chat.length} entradas de conversación` : 'Cargando actividad…'}</p>
        {state?.memories.slice(-3).map(m=><div className="overview-item" key={m.id}><span>{m.text}</span></div>)}
        {open('Ver memoria', 'Configuración', 'Memoria')}{open('Ver actividad', 'Configuración', 'Actividad')}
        <p>Documentos: biblioteca pendiente de implementación.</p>{open('Ver documentos', 'Documentos', 'Biblioteca')}
      </section>
    </div>}>{chat ?? <Button onClick={onChat}>Abrir conversación</Button>}</WorkspaceSplit>
  </div>;
}

