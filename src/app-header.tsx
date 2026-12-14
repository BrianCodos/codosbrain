import {InputControl} from './form-controls.tsx';
import { useId, useState, useEffect, useRef, type ReactNode } from 'react';
import { Brain, Search } from 'lucide-react';
import { contextual, sections, sectionLabel, type Section } from './navigation.tsx';
import { Button } from './ui.tsx';
import { request } from './api.ts';
import { LogoutButton } from './access.tsx';

type Navigate = (section: Section, page: string) => void;
const destinations = sections.flatMap(section => contextual[section].map(page => ({ section, page })));
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const targets: Record<string, [Section,string]> = {
  budgets:['Mis finanzas','Presupuestos'], categories:['Mis finanzas','Presupuestos'], groups:['Mis finanzas','Presupuestos'], movements:['Mis finanzas','Movimientos'], accounts:['Mis finanzas','Cuentas'], cards:['Mis finanzas','Mis tarjetas'], debts:['Mis finanzas','Deudas'], payments:['Mis finanzas','Deudas'], investments:['Mis finanzas','Inversiones'], subscriptions:['Suscripciones','Activas'], calendar:['Calendario','Calendario de pagos'], calendarCategories:['Calendario','Calendario de pagos'], events:['Calendario','Mis eventos'], notes:['Notas','Todas'], documents:['Documentos','Biblioteca'], memories:['Memoria','Todas'], chat_memories:['Memoria','Conversaciones'], chat:['Mi espacio','Conversación'], information:['Mi espacio','Resumen'], violeta:['Pappy','Resumen'], notifications:['Notificaciones','Bandeja'], personality:['Configuración','Bot']
};
export function NavigationSearch({ onNavigate, globalSearch=false, active=false, onClose }: { onNavigate: Navigate; globalSearch?:boolean; active?:boolean; onClose?:()=>void }) {
  const [query, setQuery] = useState('');
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [records,setRecords] = useState<{ref:string;title:string}[]>([]);
  const [total,setTotal] = useState(0);
  const [failed,setFailed] = useState(false);
  const [searching,setSearching] = useState(false);
  useEffect(()=>{ if(active) input.current?.focus(); else if(globalSearch) {setQuery('');setRecords([]);} },[active,globalSearch]);
  useEffect(()=>{ if(!globalSearch || !query.trim()) {setRecords([]);setTotal(0);setFailed(false);setSearching(false);return;} setRecords([]);setTotal(0);setFailed(false);setSearching(true); let cancelled=false; const timer=setTimeout(()=>{request<{records:{ref:string;title:string}[];total:number}>('/search?q='+encodeURIComponent(query.trim().slice(0,200))).then(result=>{if(!cancelled){setRecords(result.records);setTotal(result.total);setFailed(false);setSearching(false);}}).catch(()=>{if(!cancelled){setRecords([]);setTotal(0);setFailed(true);setSearching(false);}});},250); return ()=>{cancelled=true;clearTimeout(timer);}; },[query,globalSearch]);
  const matches = query.trim() ? destinations.filter(row => normalize(`${sectionLabel(row.section)} ${row.page}`).includes(normalize(query.trim()))).slice(0, 8) : [];
  const open = (row: typeof destinations[number]) => { onNavigate(row.section, row.page); setQuery(''); onClose?.(); };
  return <form role="search" className="shell-search" onSubmit={event => { event.preventDefault(); if (matches[0]) open(matches[0]); }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setQuery(''); }}
    onKeyDown={event => { if (event.key === 'Escape') { if(onClose) onClose(); else { setQuery(''); event.currentTarget.querySelector('input')?.focus(); } } }}>
    <Search aria-hidden="true" /><InputControl ref={input} type="search" aria-label={globalSearch?"Buscar en CodosBrain":"Buscar sección"} placeholder={globalSearch?"Buscar en CodosBrain…":"Buscar sección…"} value={query}
      aria-controls={query ? id : undefined} autoComplete="off" onChange={event => setQuery(event.target.value)} />
    {query && <div className="shell-search-results" id={id} aria-label="Resultados de navegación">
      {!matches.length && !records.length && !failed && !searching && <p role="status">{globalSearch ? "Sin resultados." : "No hay secciones con ese nombre."}</p>}
      {searching && <p role="status">Buscando…</p>}
      {failed && <p role="status">No se pudo buscar. Inténtalo de nuevo.</p>}
      {matches.map(row => <Button type="button" variant="ghost" key={`${row.section}/${row.page}`} onClick={() => open(row)}>{row.page}<small>{sectionLabel(row.section)}</small></Button>)}
      {records.map(row=>{const target=targets[row.ref.split(':')[0]];return target&&<Button type="button" variant="ghost" key={row.ref} onClick={()=>{onNavigate(...target);setQuery('');onClose?.();}}>{row.title}<small>{sectionLabel(target[0])} · {target[1]}</small></Button>;})}
      {total>records.length&&<p>Se muestran {records.length} de {total} registros. Prueba una búsqueda más específica.</p>}
    </div>}
  </form>;
}
export function AppHeader({ children, onNavigate }: { children: ReactNode; onNavigate: Navigate }) {
  return <header className="app-header">
    <a href="#contenido" className="brand" onClick={() => onNavigate('Mi espacio', 'Resumen')}><Brain aria-hidden="true" /><span>CodosBrain</span></a>
    <NavigationSearch onNavigate={onNavigate} />
    <div className="shell-location">{children}</div>
    <LogoutButton/>
  </header>;
}
