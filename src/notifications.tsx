import {InputControl, SelectControl} from './form-controls.tsx';
import {useEffect,useRef,useState,useCallback} from 'react';
import {Bell,Check,Clock,Archive,RotateCcw,ArrowUpRight,X,RefreshCw} from 'lucide-react';
import type {NotificationItem,NotificationState,NotificationPreferences} from '../server/notifications.ts';
import {Button,Badge,EmptyState,NavItem} from './ui.tsx';
import {ViewSwitcher} from './page-toolbar.tsx';
import {LoadingState} from './loading.tsx';
import {request} from './api.ts';
import type {Section} from './navigation.tsx';
import {formatBillingMoney} from './billing-format.ts';
type Item=NotificationItem&NotificationState;
type Snapshot={items:Item[];preferences:NotificationPreferences};
const severityLabels={overdue:'Vencido',today:'Hoy',soon:'En breve',upcoming:'Próximo'};
export function NotificationCard({item,busy,onAction,onOpen}:{item:Item;busy:boolean;onAction:(action:string)=>void;onOpen:()=>void}){
 return <article className="notification-card" data-unread={!item.read} aria-label={item.title}>
  <div className="notification-meta"><Badge tone={item.severity==='overdue'?'danger':item.severity==='soon'?'warning':'neutral'}>{severityLabels[item.severity]}</Badge><span>{item.category==='payment'?'Pago':'Agenda'}</span></div>
  <Button variant="ghost" className="notification-title" aria-label={'Abrir '+item.title} onClick={onOpen}>{item.title}<ArrowUpRight size={14}/></Button>
  <p><time dateTime={item.date}>{new Date(item.date.length===10?item.date+'T12:00:00Z':item.date).toLocaleString('es-CO',{timeZone:'America/Bogota',day:'numeric',month:'short',...(item.date.length>10?{hour:'2-digit',minute:'2-digit'}:{})})}</time>{item.amountMinor&&<strong>{formatBillingMoney(item.amountMinor,item.currency??'COP')}</strong>}</p>
  <div className="notification-actions"><Button variant="ghost" size="sm" icon={<Check/>} disabled={busy} aria-label={`${item.read?'Marcar como no leído':'Marcar como leído'}: ${item.title}`} onClick={()=>onAction(item.read?'unread':'read')}>{item.read?'No leído':'Leído'}</Button>
   {item.dismissed||item.snoozedUntil>new Date().toISOString()?<Button variant="ghost" size="sm" icon={<RotateCcw/>} disabled={busy} onClick={()=>onAction('restore')}>Restaurar</Button>:<><Button variant="ghost" size="sm" icon={<Clock/>} aria-label={'Posponer 24 horas: '+item.title} disabled={busy} onClick={()=>onAction('snooze')}>24 h</Button><Button variant="ghost" size="sm" icon={<Archive/>} aria-label={'Descartar: '+item.title} disabled={busy} onClick={()=>onAction('dismiss')}>Descartar</Button></>}
  </div>
 </article>;
}
export function NotificationCenter({onOpen,api=request,compact=false}:{onOpen:(section:Section,page:string)=>void;api?:typeof request;compact?:boolean}){
 const [data,setData]=useState<Snapshot|null>(null),[open,setOpen]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState('active');
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),epoch=useRef(0);
 const refresh=useCallback(async()=>{const version=++epoch.current;try{const next=await api<Snapshot>('/notifications');if(version===epoch.current){if(!Array.isArray(next.items)||!next.preferences)throw new Error('No se pudieron cargar los avisos.');setData(next);setError('');}}catch(e){if(version===epoch.current)setError((e as Error).message);}},[api]);
 useEffect(()=>{void refresh();const tick=window.setInterval(()=>void refresh(),30000);const update=()=>void refresh();window.addEventListener('focus',update);window.addEventListener('codos:data-changed',update);return()=>{epoch.current++;window.clearInterval(tick);window.removeEventListener('focus',update);window.removeEventListener('codos:data-changed',update);};},[refresh]);
 useEffect(()=>{if(open){dialog.current?.showModal();void refresh();}else{dialog.current?.close();}},[open,refresh]);
 const close=()=>{setOpen(false);trigger.current?.focus();};
 async function write(path:string,body:unknown){setBusy(true);setError('');try{await api(path,body);await refresh();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const now=new Date().toISOString(),active=(item:Item)=>!item.dismissed&&(!item.snoozedUntil||item.snoozedUntil<=now);
 const count=data?.preferences.enabled?data.items.filter(item=>active(item)&&!item.read).length:0;
 const visible=data?.items.filter(item=>filter==='history'?!active(item):active(item)&&(filter!=='unread'||!item.read))??[];
 const triggerProps={ref:trigger,className:'notification-trigger','aria-label':`Notificaciones, ${count} sin leer`,'aria-haspopup':'dialog' as const,onClick:()=>setOpen(true)};
 const counter=count>0?<Badge tone="accent">{count}</Badge>:null;
 return <>{compact?<Button {...triggerProps} variant="ghost" iconOnly icon={<Bell/>}>{counter}</Button>:<NavItem {...triggerProps}><Bell className="nav-icon" strokeWidth={1.6} aria-hidden="true"/><span className="nav-label" aria-hidden="true">Notificaciones</span>{counter}</NavItem>}
  <dialog ref={dialog} className="notification-center" aria-label="Centro de notificaciones" onCancel={close} onClose={()=>setOpen(false)}>
   <header><div><h2>Notificaciones</h2><p>{count} sin leer · Bogotá</p></div><Button iconOnly icon={<RefreshCw/>} variant="ghost" aria-label="Actualizar notificaciones" disabled={busy} onClick={()=>void refresh()}/><Button iconOnly icon={<X/>} variant="ghost" aria-label="Cerrar notificaciones" onClick={close}/></header>
   <ViewSwitcher label="Filtro de notificaciones" value={filter} options={[{value:'active',label:'Pendientes'},{value:'unread',label:'Sin leer'},{value:'history',label:'Pospuestas y descartadas'}]} onChange={setFilter}/>
   {error&&<p role="alert" className="error">{error} <Button variant="ghost" onClick={()=>void refresh()}>Reintentar</Button></p>}
   <div className="notification-list">{!data&&!error?<LoadingState label="Cargando notificaciones…" variant="list"/>:visible.length?visible.map(item=><NotificationCard key={item.id} item={item} busy={busy} onAction={action=>void write('/notifications/state',{id:item.id,action})} onOpen={()=>{onOpen(item.section as Section,item.page);close();}}/>):<EmptyState icon={<Check/>} title="No hay avisos en esta vista"/>}</div>
   {data&&<details className="notification-settings"><summary>Preferencias de avisos</summary><label>Anticipación<SelectControl value={data.preferences.days} disabled={busy} onChange={e=>void write('/notifications/preferences',{...data.preferences,days:Number(e.target.value)})}>{[1,3,7,14,30].map(days=><option key={days} value={days}>{days} {days===1?'día':'días'}</option>)}</SelectControl></label><label><InputControl type="checkbox" checked={data.preferences.enabled} disabled={busy} onChange={e=>void write('/notifications/preferences',{...data.preferences,enabled:e.target.checked})}/>Mostrar contador de avisos</label><p>Eventos, recordatorios y vencimientos registrados en CodosBrain. Los avisos se consultan dentro de la app.</p></details>}
  </dialog>
 </>;
}
