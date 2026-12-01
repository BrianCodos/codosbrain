import {LoadingState} from './loading.tsx';
import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Wallet, CalendarDays, Receipt, BookOpen, Inbox, MessageSquare, ChartNoAxesCombined, ArrowLeftRight } from 'lucide-react';
import { PageToolbar } from './page-toolbar.tsx';
import { Button, Badge, MetricCard } from './ui.tsx';
import { DashboardPanel } from './dashboard-panel.tsx';
import { MoneyMetric } from './money-metric.tsx';
import { request, type State } from './api.ts';
import type { Reminder } from '../server/reminders.ts';
import type { InformationRow } from '../server/information.ts';
import { type FinanceData, money, Progress, ratio } from './finance-ui.tsx';
import { accountMinor, copMinor } from './account-money.ts';
import type { Section } from './navigation.tsx';
import { bogotaDay } from './reminder-dates.ts';
import { eventType } from '../shared/event-types.ts';
import { demoReminders } from './reminder-demo.ts';
import { PaymentList } from './payment-list.tsx';

const shortDate=(value:string)=>new Date(value.slice(0,10)+'T12:00:00-05:00').toLocaleDateString('es-CO',{day:'numeric',month:'short',timeZone:'America/Bogota'});
export function Overview({ state, finance, visible, onOpen, onChat }: {
 onChat:()=>void;state:State|null;finance:FinanceData|null;visible:boolean;onOpen:(section:Section,page:string)=>void;
}) {
 const [events,setEvents]=useState<Reminder[]|null>(null),[information,setInformation]=useState<InformationRow[]|null>(null),[errors,setErrors]=useState<string[]>([]);
 const [budgetId,setBudgetId]=useState('');
 useEffect(()=>{
  if(!visible)return;let current=true;
  void Promise.allSettled([request<{events:Reminder[]}>('/reminders'),request<{rows:InformationRow[]}>('/information')]).then(results=>{
   if(!current)return;const [agenda,inbox]=results;
   if(agenda.status==='fulfilled')setEvents(agenda.value.events);else setEvents(null);
   if(inbox.status==='fulfilled')setInformation(inbox.value.rows);else setInformation(null);
   setErrors(results.flatMap((r,i)=>r.status==='rejected'?[`No se pudo actualizar ${i===0?'la agenda':'la información de tus apps'}.`]:[]));
  });return()=>{current=false;};
 },[visible,state]);
 const today=bogotaDay(),month=today.slice(0,7),next=new Date(month+'-01T12:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
 const upcoming=[...(events??[]),...demoReminders(month),...demoReminders(next.toISOString().slice(0,7))].filter(e=>!e.archived&&(e.allDay?e.end>today:Date.parse(e.end)>=Date.now())).sort((a,b)=>a.start.localeCompare(b.start));
 const agenda=upcoming.filter(e=>e.kind!=='bill'), bills=upcoming.filter(e=>e.kind==='bill');
 const obligations=(finance?.calendar??[]).filter(e=>!e.attended);
 const payments=[...bills.map(e=>({id:e.id,title:e.title,date:e.start.slice(0,10),amountCop:'amountCop' in e?e.amountCop as string:undefined})),...obligations.map(e=>({id:e.id,title:e.concept,date:e.date,amountCop:e.amountCop}))].sort((a,b)=>a.date.localeCompare(b.date));
 const budgets=(finance?.budgets??[]).filter(b=>!b.archived).sort((a,b)=>String(b.start).localeCompare(String(a.start)));
 const budget=budgets.find(b=>b.id===budgetId)??budgets.find(b=>b.start<=today&&b.end>=today)??budgets[0];
 const limit=BigInt(budget?.limitCop??'0'),spent=BigInt(budget?.executedCop??budget?.spentCop??'0');
 const movements=[...(finance?.movements??[])].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
 const memories=state?state.memories.length+(state.chatMemoryCount??0):0;
 const review=information?.filter(r=>r.status==='review').length??0;
 const go=(section:Section,page:string)=>()=>onOpen(section,page);
 return <div className="home-dashboard">
  <PageToolbar label="Resumen" context={<time dateTime={today}>{new Date(today+'T12:00:00-05:00').toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long',timeZone:'America/Bogota'})}</time>}><Button icon={<MessageSquare/>} onClick={onChat}>Abrir conversación</Button><Button variant="ghost" icon={<CalendarDays/>} onClick={go('Calendario','Calendario')}>Ver calendario</Button></PageToolbar>
  <div className="dashboard-intro"><div><p className="dashboard-eyebrow">MI ESPACIO</p><h2>Todo lo importante, a la vista.</h2><p>Tu dinero, tus próximos planes y lo que quieres recordar.</p></div><span className="dashboard-intro-mark" aria-hidden="true"><ChartNoAxesCombined/></span></div>
  {errors.map(error=><p role="alert" className="error" key={error}>{error}</p>)}
  <div className="dashboard-metrics">
   <MoneyMetric preferenceKey="home-balance" label="Saldo en cuentas" value={finance?copMinor((finance.accounts??[]).reduce((sum,a)=>sum+accountMinor(a),0n)):'—'} hint={finance?`${finance.accounts?.length??0} ${(finance.accounts?.length??0)===1?'cuenta':'cuentas'} · COP`:'Cargando cuentas'} tone="accent"/>
   <MetricCard label="En tu agenda" value={events?agenda.length:'—'} hint="Próximos eventos y recordatorios" icon={<CalendarDays/>}/>
   <MetricCard label="Pagos pendientes" value={events&&finance?payments.length:'—'} hint="Facturas y obligaciones" icon={<Receipt/>}/>
   <MetricCard label="Memorias guardadas" value={state?memories:'—'} hint="Conversaciones y notas personales" icon={<BookOpen/>}/>
  </div>
  <div className="dashboard-columns">
   <div className="dashboard-column">
    <DashboardPanel title="Tu presupuesto" icon={Wallet} action="Ver presupuestos" onOpen={go('Mis finanzas','Presupuestos')}>
     {!finance?<LoadingState variant="form" label="Cargando presupuesto…"/>:!budget?<p className="dashboard-empty">Crea un presupuesto para organizar tus gastos del mes.</p>:<>
      <div className="dashboard-budget-top"><label>Periodo<select aria-label="Presupuesto del resumen" value={budget.id} onChange={e=>setBudgetId(e.target.value)}>{budgets.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><Badge tone={spent>limit?'warning':'neutral'}>{ratio(spent,limit)}% ejecutado</Badge></div>
      <dl className="dashboard-budget-values"><div><dt>Disponible</dt><dd>{money(limit-spent)}</dd></div><div><dt>Ejecutado</dt><dd>{money(spent)}</dd></div><div><dt>Asignado</dt><dd>{money(limit)}</dd></div></dl>
      <Progress value={spent} total={limit} label="Ejecución del presupuesto"/>
      <div className="dashboard-budget-footer"><span>{shortDate(budget.start)} — {shortDate(budget.end)}</span><Button variant="ghost" size="sm" onClick={go('Mis finanzas','Resumen')}>Resumen financiero <ArrowUpRight size={14}/></Button></div>
     </>}
    </DashboardPanel>
    <DashboardPanel title="Actividad reciente" icon={ArrowLeftRight} action="Ver movimientos" onOpen={go('Mis finanzas','Movimientos')}>
     {!finance?<LoadingState label="Cargando movimientos…"/>:!movements.length?<p className="dashboard-empty">Los movimientos que registres aparecerán aquí.</p>:<ul className="dashboard-rows" aria-label="Últimos movimientos">{movements.map(m=><li key={m.id}><span className="dashboard-row-icon" data-tone={m.kind==='income'?'income':'expense'}>{m.kind==='income'?<ArrowDownLeft/>:<ArrowUpRight/>}</span><span className="dashboard-row-copy"><strong>{m.concept}</strong><small>{m.category||'Movimiento'}</small></span><time dateTime={m.date}>{shortDate(m.date)}</time><strong className="dashboard-amount">{m.kind==='income'?'+':'−'} {money(m.amountCop)}</strong></li>)}</ul>}
    </DashboardPanel>
    <DashboardPanel title="Tu memoria" icon={BookOpen} action="Ver memoria" onOpen={go('Configuración','Memoria')} className="dashboard-knowledge">
     <p className="dashboard-knowledge-summary"><strong>{state?memories:'—'}</strong><span>recuerdos a tu alcance<small>{state?state.chat.length:'—'} mensajes en tu historial</small></span></p>
     <p className="dashboard-note">Encuentra lo que has hablado y conserva lo que importa.</p><Button variant="ghost" size="sm" onClick={go('Configuración','Memoria')}>Explorar memoria <ArrowUpRight size={14}/></Button>
    </DashboardPanel>
   </div>
   <div className="dashboard-column">
    <DashboardPanel title="Lo próximo" icon={CalendarDays} action="Ver agenda" onOpen={go('Calendario','Agenda')}>
     {!events?errors.length?<p className="dashboard-empty">Agenda no disponible.</p>:<LoadingState label="Cargando agenda…"/>:!agenda.length?<p className="dashboard-empty">Tu agenda está libre. Añade tu próximo plan en Calendario.</p>:<ul className="dashboard-agenda" aria-label="Próximos eventos">{agenda.slice(0,3).map(e=><li key={e.id}><time className="ui-date-tile" dateTime={e.start}><strong>{Number(e.start.slice(8,10))}</strong><span>{new Date(e.start.slice(0,10)+'T12:00:00-05:00').toLocaleDateString('es-CO',{month:'short',timeZone:'America/Bogota'})}</span></time><div><strong>{e.title}</strong><small><i className="event-type-dot" style={{background:eventType(e.kind).color}}/>{eventType(e.kind).label} · {e.allDay?'Todo el día':new Date(e.start).toLocaleTimeString('es-CO',{hour:'numeric',minute:'2-digit',timeZone:'America/Bogota'})}</small></div></li>)}</ul>}
    </DashboardPanel>
    <DashboardPanel title="Próximos pagos" icon={Receipt} action="Ver calendario de pagos" onOpen={go('Calendario','Calendario de pagos')}>
     {events&&finance?<><PaymentList items={payments.slice(0,4)}/>{!payments.length&&<p className="dashboard-empty">No hay pagos pendientes.</p>}</>:errors.length?<p className="dashboard-empty">Pagos no disponibles.</p>:<LoadingState label="Cargando pagos…"/>}
    </DashboardPanel>
    <DashboardPanel title="Información de tus apps" icon={Inbox} action="Ver información" onOpen={go('Mi espacio','Información')} className="dashboard-knowledge">
     <Badge tone={review?'warning':'neutral'}>{information?`${review} por revisar`:'Sin actualizar'}</Badge><p className="dashboard-note">{information?`${information.filter(r=>r.status==='saved').length} correos con información incorporada.`:'Consulta el estado de tu información y conexiones.'}</p>
     <Button variant="ghost" size="sm" onClick={go('Configuración','Apps conectadas')}>Gestionar conexiones <ArrowUpRight size={14}/></Button>
    </DashboardPanel>
   </div>
  </div>
 </div>;
}
