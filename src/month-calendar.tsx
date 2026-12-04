import {ActionControl} from './form-controls.tsx';
import { createContext, useContext, useState, useId, useRef, useEffect, type CSSProperties, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Plus, PanelRightClose, PanelRightOpen, Pin, Maximize2 } from 'lucide-react';
import { Button } from './ui.tsx';
import { dateKey, getMonthGrid } from './calendar-grid.ts';
import { bogotaDay, shiftMonth } from './reminder-dates.ts';
import { eventType, eventTypes, type EventKind } from '../shared/event-types.ts';

export function EventTypeFilter({ selected, onChange, disabled, only, googleOnly = false, onGoogleChange }: {
  selected: EventKind[]; onChange: (values: EventKind[]) => void; disabled?: boolean; only?: EventKind;
  googleOnly?: boolean; onGoogleChange?: (value: boolean) => void;
}) {
  return <div className="ui-event-filters" role="group" aria-label="Tipos de evento">
    {!only && <Button variant="ghost" aria-pressed={!selected.length && !googleOnly} disabled={disabled} onClick={() => { onChange([]); onGoogleChange?.(false); }}>Todos</Button>}
    {(Object.keys(eventTypes) as EventKind[]).filter(kind => !only || kind === only).map(kind => <Button key={kind} variant="ghost"
      aria-pressed={only === kind || selected.includes(kind)} disabled={disabled || !!only}
      onClick={() => onChange(selected.includes(kind) ? selected.filter(value => value !== kind) : [...selected, kind])}>
      <EventTypeLabel kind={kind} />
    </Button>)}
    {onGoogleChange && <Button variant="ghost" aria-pressed={googleOnly} disabled={disabled} onClick={() => onGoogleChange(!googleOnly)}>Google Calendar</Button>}
  </div>;
}

export function EventTypeLabel({ kind }: { kind: unknown }) {
  const type = eventType(kind);
  return <span className="ui-event-type" style={{ '--event-color': type.color } as CSSProperties}><i aria-hidden="true" />{type.label}</span>;
}
export function CalendarLegend() {
  return <div className="ui-calendar-legend" aria-label="Colores por tipo">{Object.keys(eventTypes).map(kind => <EventTypeLabel key={kind} kind={kind} />)}</div>;
}
type AgendaMode='docked'|'floating'|'hidden';
const AgendaDock=createContext<{mode:AgendaMode;setMode:(mode:AgendaMode)=>void}|null>(null);
export function CalendarAgendaHeader({ day, title = 'Agenda del mes', onClear }: { day?: string; title?: string; onClear: () => void }) {
  const dock=useContext(AgendaDock);
  return <div className="ui-calendar-agenda-heading"><h3>{day ? `Agenda · ${day}` : title}</h3><div className="ui-calendar-panel-actions">{day && <Button variant="ghost" size="sm" onClick={onClear}>Ver todos</Button>}{dock&&<>
    <Button variant="ghost" size="sm" iconOnly icon={dock.mode==='floating'?<Pin/>:<Maximize2/>} title={dock.mode==='floating'?'Acoplar agenda':'Desacoplar agenda'} aria-label={dock.mode==='floating'?'Acoplar agenda':'Desacoplar agenda'} onClick={()=>dock.setMode(dock.mode==='floating'?'docked':'floating')}/>
    <Button variant="ghost" size="sm" iconOnly icon={<PanelRightClose/>} title="Ocultar agenda" aria-label="Ocultar agenda" onClick={()=>dock.setMode('hidden')}/>
  </>}</div></div>;
}

export interface CalendarItem {
  id: string; title: string; typeLabel: string; color: string;
  completed?: boolean; onClick?: () => void;
}
export function CalendarItemLabel({ item, disabled = false }: { item: CalendarItem; disabled?: boolean }) {
  const style = { '--event-color': item.color } as CSSProperties;
  const label = `${item.typeLabel}: ${item.title}`;
  return item.onClick ? <ActionControl type="button" className="ui-calendar-item" data-completed={item.completed || undefined} style={style} title={label} aria-label={label} disabled={disabled} onClick={item.onClick}>{item.title}</ActionControl>
    : <span className="ui-calendar-item" data-completed={item.completed || undefined} style={style} title={label}>{item.title}</span>;
}
export function MonthNavigation({ month, onChange, disabled, children, onToday }: {
  month: string; onChange: (month: string) => void; disabled?: boolean; children?: ReactNode; onToday?: (day: string) => void;
}) {
  const title = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month + '-01T12:00:00Z'));
  return <div className="ui-month-navigation" role="group" aria-label="Navegación mensual">
    <Button variant="ghost" iconOnly icon={<ChevronLeft />} aria-label="Mes anterior" disabled={disabled} onClick={() => onChange(shiftMonth(month, -1))} />
    <h3>{title}</h3>
    <Button variant="ghost" iconOnly icon={<ChevronRight />} aria-label="Mes siguiente" disabled={disabled} onClick={() => onChange(shiftMonth(month, 1))} />
    {children}
    <Button variant="secondary" disabled={disabled} onClick={() => { const today = bogotaDay(); onChange(today.slice(0, 7)); onToday?.(today); }}>Hoy</Button>
  </div>;
}
export function CalendarLayout({ children, aside, stacked = false }: { children: ReactNode; aside: ReactNode; stacked?: boolean }) {
  const [mode,setMode]=useState<AgendaMode>('docked');const id=useId();const restore=useRef<HTMLButtonElement>(null);
  useEffect(()=>{if(mode==='hidden'&&!stacked)restore.current?.focus();},[mode,stacked]);
  const change=(next:AgendaMode)=>setMode(next);
  return <AgendaDock.Provider value={stacked?null:{mode,setMode:change}}><div className="ui-calendar-layout" data-stacked={stacked || undefined} data-agenda-mode={stacked?'docked':mode}>
    {!stacked&&<div className="ui-calendar-main">{children}</div>}
    {!stacked&&mode==='hidden'&&<Button ref={restore} className="ui-calendar-restore" variant="secondary" icon={<PanelRightOpen/>} aria-controls={id} aria-expanded={false} onClick={()=>change('docked')}>Mostrar agenda</Button>}
    <div id={id} className="ui-calendar-aside" hidden={!stacked&&mode==='hidden'} onKeyDown={e=>{if(e.key==='Escape'&&mode==='floating'){change('docked');}}}>{aside}</div>
  </div></AgendaDock.Provider>;
}
export function MonthCalendar({ month, selectedDay, today = bogotaDay(), onSelectDay, onCreateDay, itemsForDay, disabled, footer, dayFooter, density='normal' }: {
  month: string; dayFooter?: (day:string)=>ReactNode; selectedDay?: string; today?: string; onSelectDay: (day: string) => void;
  itemsForDay: (day: string) => CalendarItem[]; disabled?: boolean; footer?: ReactNode; onCreateDay?: (day: string) => void; density?:'normal'|'compact';
}) {
  const weeks = getMonthGrid(Number(month.slice(0, 4)), Number(month.slice(5)) - 1);
  return <section className="ui-month-calendar" data-density={density} aria-label="Calendario mensual">
    <div className="ui-calendar-weekdays" aria-hidden="true">{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(label => <span key={label}>{label}</span>)}</div>
    <div className="ui-calendar-days">{weeks.flat().map(cell => {
      const key = dateKey(cell.date), items = itemsForDay(key), inactive = disabled || !cell.isCurrentMonth;
      return <div className="ui-calendar-day" key={key} data-adjacent={!cell.isCurrentMonth || undefined} data-selected={selectedDay === key || undefined}>
        <ActionControl type="button" className="ui-calendar-select" disabled={inactive} aria-label={`${key}, ${items.length} eventos`} aria-pressed={selectedDay === key} onClick={() => onSelectDay(key)}>
          <span className="ui-calendar-number" aria-current={key === today ? 'date' : undefined}>{cell.date.getDate()}</span>
        </ActionControl>
        {onCreateDay && cell.isCurrentMonth && <Button className="ui-calendar-create" variant="ghost" iconOnly icon={<Plus size={14} />} disabled={inactive}
          aria-label={`Crear evento el ${key}`} title={`Crear evento el ${key}`} onClick={() => onCreateDay(key)} />}
        {items.length > 1 && <span className="ui-calendar-compact-count" aria-hidden="true">+{items.length - 1}</span>}
        <div className="ui-calendar-items">{items.slice(0, 2).map(item => <CalendarItemLabel key={item.id} item={item} disabled={inactive} />)}
          {items.length > 2 && <span className="ui-calendar-more">+{items.length - 2} más</span>}
        </div>
        {cell.isCurrentMonth&&dayFooter?.(key)}
        <span className="ui-calendar-dots" aria-hidden="true">{items.slice(0, 3).map(item => <i key={item.id} style={{ background: item.color }} />)}{items.length > 3 && `+${items.length - 3}`}</span>
      </div>;
    })}</div>
    <div className="ui-calendar-footer">{footer ?? <CalendarLegend />}</div>
  </section>;
}
