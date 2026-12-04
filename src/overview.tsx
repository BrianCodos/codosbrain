import {formatBillingMoney,billingTotals} from './billing-format.ts';
import {useEffect,useState} from 'react';
import {CalendarDays,ChevronLeft,ChevronRight,MessageSquare,RefreshCw,Bell,Users,Receipt,ArrowUpRight,Clock,CheckCircle2} from 'lucide-react';
import {PageToolbar,ViewSwitcher,ToolbarAction} from './page-toolbar.tsx';
import {Button,MetricCard,Surface} from './ui.tsx';
import {MonthCalendar} from './month-calendar.tsx';
import {InvestmentDay} from './investment-day.tsx';
import {LoadingState} from './loading.tsx';
import {request,type State} from './api.ts';
import type {Reminder} from '../server/reminders.ts';
import type {Section} from './navigation.tsx';
import {type FinanceData,money} from './finance-ui.tsx';
import {bogotaDay,shiftDay,shiftMonth} from './reminder-dates.ts';
import {eventType} from '../shared/event-types.ts';
import {demoReminders} from './reminder-demo.ts';
import {organizerDays,organizerItems,organizerRange,type OrganizerView,type OrganizerItem} from './organizer.ts';

const views=[{value:'day',label:'Día'},{value:'week',label:'Semana'},{value:'month',label:'Mes'}] as const;
const dateLabel=(day:string,options:Intl.DateTimeFormatOptions={day:'numeric',month:'long'})=>new Date(day+'T12:00:00Z').toLocaleDateString('es-CO',{...options,timeZone:'America/Bogota'});
const hour=(date:string)=>new Date(date).toLocaleTimeString('es-CO',{hour:'numeric',minute:'2-digit',timeZone:'America/Bogota'});
function AgendaRow({item,onOpen}:{item:OrganizerItem;onOpen:()=>void}){
 const type=eventType(item.kind);
 return <li className="organizer-event"><time dateTime={item.start}>{item.allDay?'Todo el día':hour(item.start)}{!item.allDay&&<small>{hour(item.end)}</small>}</time><span className="organizer-event-marker" style={{background:type.color}}/><div className="organizer-event-copy"><strong>{item.title}</strong><span>{type.label}{item.location?' · '+item.location:''}</span></div>{(item.amountMinor||item.amountCop)&&<span className="organizer-amount">{item.amountMinor?formatBillingMoney(item.amountMinor,item.currency??'COP'):money(item.amountCop!)}</span>}<Button variant="ghost" size="sm" iconOnly icon={<ArrowUpRight/>} aria-label={'Ver '+item.title} onClick={onOpen}/></li>;
}
export function Overview({state,finance,visible,onOpen,onChat,today:fixedToday}:{state:State|null;finance:FinanceData|null;visible:boolean;onOpen:(section:Section,page:string)=>void;onChat:()=>void;today?:string}){
 const [clockDay,setClockDay]=useState(bogotaDay),today=fixedToday??clockDay;
 const [anchor,setAnchor]=useState(today),[view,setView]=useState<OrganizerView>('week');
 const [events,setEvents]=useState<Reminder[]|null>(null),[error,setError]=useState(false),[loading,setLoading]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{const timer=window.setInterval(()=>setClockDay(bogotaDay()),60000);return()=>window.clearInterval(timer);},[]);
 useEffect(()=>{if(!visible)return;let current=true;setLoading(true);void request<{events:Reminder[]}>('/reminders').then(data=>{if(current){setEvents(data.events);setError(false);}}).catch(()=>{if(current)setError(true);}).finally(()=>{if(current)setLoading(false);});return()=>{current=false;};},[visible,state,revision]);
 const range=organizerRange(anchor,view),days=organizerDays(range);
 const months=[...new Set(days.map(d=>d.date.slice(0,7)))];
 const items=organizerItems([...(events??[]),...months.flatMap(demoReminders)],(finance?.calendar??[]).map(p=>({id:p.id,concept:p.concept,date:p.date,amountCop:p.amountCop,attended:p.attended,archived:p.archived})));
 const grouped=organizerDays(range,items),ids=new Set(grouped.flatMap(d=>d.items.map(e=>e.id))),period=items.filter(e=>ids.has(e.id));
 const meetings=period.filter(e=>['meeting','medical','exam','event'].includes(e.kind??'event'));
 const reminders=period.filter(e=>e.kind==='reminder'),payments=period.filter(e=>e.kind==='bill');
 const overdue=items.filter(e=>e.kind==='bill'&&!e.demo&&e.start<today).sort((a,b)=>a.start.localeCompare(b.start));
 const calendarDays=organizerDays(organizerRange(anchor,'month'),items);
 const ready=events!==null&&finance!==null;
 const title=view==='day'?'Tu día, en orden.':view==='week'?'Tu semana, en orden.':'Tu mes, en orden.';
 const periodLabel=view==='day'?dateLabel(anchor,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):view==='month'?dateLabel(range.start,{month:'long',year:'numeric'}):`${dateLabel(range.start,{day:'numeric',month:'short'})} — ${dateLabel(shiftDay(range.end,-1),{day:'numeric',month:'short',year:'numeric'})}`;
 const move=(direction:number)=>setAnchor(view==='month'?shiftMonth(anchor.slice(0,7),direction)+'-01':shiftDay(anchor,direction*(view==='week'?7:1)));
 const openItem=(item:OrganizerItem)=>item.managedBy?onOpen('Suscripciones','Activas'):onOpen('Calendario',item.kind==='bill'?'Calendario de pagos':'Agenda');
 return <div className="home-organizer">
  <PageToolbar label="Organizador" filters={<ViewSwitcher label="Periodo del organizador" value={view} options={views} onChange={setView}/>}>
   <ToolbarAction label="Periodo anterior" icon={<ChevronLeft/>} onClick={()=>move(-1)}/><Button variant="ghost" size="sm" onClick={()=>setAnchor(today)}>Hoy</Button><ToolbarAction label="Periodo siguiente" icon={<ChevronRight/>} onClick={()=>move(1)}/>
   <Button variant="ghost" size="sm" icon={<CalendarDays/>} onClick={()=>onOpen('Calendario','Calendario')}>Ver calendario</Button><ToolbarAction label="Abrir conversación" icon={<MessageSquare/>} onClick={onChat}/><ToolbarAction label="Actualizar organizador" icon={<RefreshCw/>} disabled={loading} onClick={()=>setRevision(n=>n+1)}/>
  </PageToolbar>
  <header className="organizer-intro"><div><p className="organizer-eyebrow">MI ESPACIO · ORGANIZADOR</p><h2>{title}</h2><p>{periodLabel}</p></div><InvestmentDay positions={finance?.investments??[]} onOpen={()=>onOpen('Mis finanzas','Inversiones')}/></header>
  {error&&<p role="alert" className="error">No se pudo actualizar la agenda.{events?' Conservamos la última información disponible.':''} <Button variant="ghost" size="sm" onClick={()=>setRevision(n=>n+1)}>Reintentar</Button></p>}
  <div className="organizer-metrics"><MetricCard label="Eventos y citas" value={events?meetings.length:'—'} hint="En el periodo" icon={<Users/>}/><MetricCard label="Recordatorios" value={events?reminders.length:'—'} hint="En el periodo" icon={<Bell/>}/><MetricCard label="Pagos pendientes" value={ready?payments.length:'—'} hint={ready?(billingTotals(payments)||'Sin importe')+' · importes registrados':'En el periodo'} icon={<Receipt/>}/></div>
  <div className="organizer-layout">
   <Surface className="organizer-agenda" aria-label="Agenda del periodo"><header className="organizer-panel-heading"><h3><CalendarDays/>Agenda</h3><span>{ready?`${period.length} ${period.length===1?'compromiso':'compromisos'}`:'Actualizando…'} · Bogotá</span><Button variant="ghost" size="sm" icon={<CalendarDays/>} onClick={()=>onOpen('Calendario','Calendario')}>Volver al calendario</Button></header>
    {!events&&!error?<LoadingState variant="list" label="Cargando organizador…"/>:!events?<p className="organizer-empty">La agenda no está disponible. Reintenta la consulta.</p>:<>
     {view==='week'&&<div className="organizer-week" aria-label="Días de la semana">{grouped.map(day=><Button key={day.date} variant="ghost" aria-current={day.date===today?'date':undefined} aria-label={'Ver día '+dateLabel(day.date)} onClick={()=>{setAnchor(day.date);setView('day');}}><span>{dateLabel(day.date,{weekday:'short'})}</span><strong>{Number(day.date.slice(8))}</strong><small>{day.items.length?`${day.items.length} ${day.items.length===1?'plan':'planes'}`:'Libre'}</small></Button>)}</div>}
     {grouped.filter(d=>d.items.length).map(day=><section className="organizer-day" key={day.date}><h4><time dateTime={day.date}>{dateLabel(day.date,{weekday:'long',day:'numeric',month:'short'})}</time>{day.date===today&&<span>Hoy</span>}</h4><ul>{day.items.map(item=><AgendaRow key={item.id} item={item} onOpen={()=>openItem(item)}/>)}</ul></section>)}
     {!period.length&&<div className="organizer-empty"><CheckCircle2/><h3>Un espacio libre en tu agenda</h3><p>No hay compromisos en este periodo.</p><Button variant="secondary" onClick={onChat}>Organizar desde el chat</Button></div>}
    </>}
   </Surface>
   <aside className="organizer-aside" aria-label="Planificación"><Surface className="organizer-month"><header className="organizer-panel-heading"><h3>{dateLabel(anchor,{month:'long',year:'numeric'})}</h3><CalendarDays/></header><MonthCalendar density="compact" month={anchor.slice(0,7)} today={today} selectedDay={anchor} onSelectDay={day=>{setAnchor(day);setView('day');}} itemsForDay={day=>(calendarDays.find(d=>d.date===day)?.items??[]).map(item=>({id:item.id,title:item.title,typeLabel:eventType(item.kind).label,color:eventType(item.kind).color}))} footer={<p className="organizer-calendar-note">Selecciona un día para ver sus planes.</p>}/></Surface>
    <Surface className="organizer-attention" aria-label="Por resolver"><header className="organizer-panel-heading"><h3><Clock/>Por resolver</h3></header>{!finance?<LoadingState label="Cargando pendientes…"/>:overdue.length?<><p>{overdue.length} {overdue.length===1?'pago anterior pendiente':'pagos anteriores pendientes'}</p><ul>{overdue.slice(0,4).map(item=><li key={item.id}><div><strong>{item.title}</strong><small>{dateLabel(item.start)}</small></div>{(item.amountMinor||item.amountCop)&&<span>{item.amountMinor?formatBillingMoney(item.amountMinor,item.currency??'COP'):money(item.amountCop!)}</span>}</li>)}</ul><Button variant="ghost" size="sm" onClick={()=>onOpen('Calendario','Calendario de pagos')}>Revisar pagos <ArrowUpRight/></Button></>:<div className="organizer-clear"><CheckCircle2/><p>No tienes pagos anteriores pendientes registrados.</p></div>}</Surface>
   </aside>
  </div>
 </div>;
}


