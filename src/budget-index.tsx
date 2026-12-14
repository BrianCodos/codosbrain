import {InputControl} from './form-controls.tsx';
import { Button } from './ui.tsx';
import { useState, useEffect, useRef } from 'react';
import type { FinanceRecord } from '../server/finance.ts';
import { FinanceForm } from './finance-form.tsx';
import { money, type FinanceActions } from './finance-ui.tsx';
import { Table, type TableColumn } from './data-table.tsx';
import { Eye, Pencil, Copy, Trash2, Share2, MoreVertical } from 'lucide-react';
import { PageToolbar } from './page-toolbar.tsx';
import { ShareLink } from './share-link.tsx';
import {useMobileViewport} from './mobile-shell.tsx';
import {pendingKey,request} from './api.ts';

function DeleteBudget({row,actions,onClose}:{row:FinanceRecord;actions:FinanceActions;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),cancel=useRef<HTMLButtonElement>(null);useEffect(()=>{dialog.current?.showModal();cancel.current?.focus();},[]);
 return <dialog ref={dialog} className="archive-confirm panel" aria-label={'Borrar '+row.name} onCancel={e=>{e.preventDefault();if(!actions.busy)onClose();}}><h3>Borrar {row.name}</h3><p>Se eliminarán definitivamente el presupuesto, sus categorías, grupos y gastos asociados.</p><div className="finance-actions"><Button disabled={actions.busy} onClick={()=>void actions.execute(async()=>{const body={scope:'budgets',id:row.id,version:row.version};const pending=pendingKey('/finance/remove-record',body);await request('/finance/remove-record',{...body,idempotencyKey:pending.key});pending.complete();await actions.refresh();onClose();})}>Borrar presupuesto</Button><Button ref={cancel} variant="secondary" disabled={actions.busy} onClick={onClose}>Cancelar</Button></div></dialog>;
}

export function BudgetIndex({ budgets, onSelect, actions }: {
  budgets: FinanceRecord[]; onSelect: (id: string) => void; actions: FinanceActions;
}) {
  const mobile=useMobileViewport();
  const [options,setOptions]=useState<string|null>(null);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<FinanceRecord | null>(null);
  const [duplicating,setDuplicating]=useState<FinanceRecord|null>(null),[deleting,setDeleting]=useState<FinanceRecord|null>(null),[sharing,setSharing]=useState<FinanceRecord|null>(null);
  const active = budgets.filter(row => !row.archived);
  const rows = active.filter(row => row.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  if(duplicating)return <div className="panel budget-index-form"><PageToolbar label="Duplicar presupuesto"><Button variant="secondary" disabled={actions.busy} onClick={()=>setDuplicating(null)}>Volver a la lista</Button></PageToolbar><p>Se copiarán los grupos, categorías y asignaciones. Sin copiar gastos ni estados completados.</p><FinanceForm title="Duplicar presupuesto" operation="duplicate-budget" extra={{id:duplicating.id,version:duplicating.version}} fields={[{name:'name',label:'Nombre',value:duplicating.name+' · copia'},{name:'start',label:'Inicio',type:'date',value:duplicating.start},{name:'end',label:'Fin',type:'date',value:duplicating.end}]} {...actions} onSaved={row=>{setDuplicating(null);onSelect(row.id);}}/></div>;
  if (creating || editing) return <div className="panel budget-index-form">
    <PageToolbar label="Presupuesto" context={editing ? 'Editar presupuesto' : 'Nuevo presupuesto'}><Button className="secondary" disabled={actions.busy} onClick={() => { setCreating(false); setEditing(null); }}>Volver a la lista</Button></PageToolbar>
    <FinanceForm title={editing ? 'Guardar presupuesto' : 'Nuevo presupuesto'} operation="budgets" extra={editing ? { id: editing.id, version: editing.version } : {}} fields={[
      { name: 'name', label: 'Nombre', value: editing?.name }, { name: 'limitCop', label: 'Presupuesto total COP', value: editing?.limitCop },
      { name: 'start', label: 'Inicio', type: 'date', value: editing?.start }, { name: 'end', label: 'Fin', type: 'date', value: editing?.end },
    ]} {...actions} onSaved={row => { setCreating(false); setEditing(null); onSelect(row.id); }} />
  </div>;
  const columns: TableColumn<FinanceRecord>[] = [
    { key: 'name', header: 'Presupuesto', value: row => row.name, filter: 'text', render: row => <Button variant="ghost" className="budget-index-open" onClick={() => onSelect(row.id)}>{row.name}</Button> },
    { key: 'period', header: 'Periodo', value: row => row.start, endValue: row => row.end, filter: 'date', render: row => <span className="ui-table-period" title={row.periodNote}><span>{row.start}</span><span>{row.end}</span></span> },
    { key: 'assigned', header: 'Asignado', value: row => BigInt(row.limitCop), filter: 'number', align: 'right', render: row => money(row.limitCop) },
    { key: 'spent', header: 'Gastos registrados', value: row => BigInt(row.spentCop ?? '0'), filter: 'number', align: 'right', render: row => money(row.spentCop ?? '0') },
    { key: 'executed', header: 'Ejecutado', value: row => BigInt(row.executedCop ?? row.spentCop ?? '0'), filter: 'number', align: 'right', render: row => money(row.executedCop ?? row.spentCop ?? '0') },
    { key: 'available', header: 'Disponible', value: row => BigInt(row.limitCop) - BigInt(row.executedCop ?? row.spentCop ?? '0'), filter: 'number', align: 'right', render: row => money(BigInt(row.limitCop) - BigInt(row.executedCop ?? row.spentCop ?? '0')) },
    { key: 'actions', header: 'Acciones', align: 'center', render: row => <div className="ui-table-actions"><Button variant="ghost" size="sm" iconOnly icon={<Eye size={16} />} aria-label={`Abrir ${row.name}`} title="Abrir" onClick={() => onSelect(row.id)} /><Button variant="ghost" size="sm" iconOnly icon={<Pencil size={16} />} aria-label={`Editar ${row.name}`} title="Editar" disabled={actions.busy} onClick={() => setEditing(row)} /><Button variant="ghost" size="sm" iconOnly icon={<Copy/>} aria-label={`Duplicar ${row.name}`} title="Duplicar" disabled={actions.busy} onClick={()=>setDuplicating(row)}/><Button variant="ghost" size="sm" iconOnly icon={<Share2/>} aria-label={`Compartir ${row.name}`} title="Compartir" disabled={actions.busy} onClick={()=>setSharing(row)}/><Button variant="ghost" size="sm" iconOnly icon={<Trash2/>} aria-label={`Borrar ${row.name}`} title="Borrar" disabled={actions.busy} onClick={()=>setDeleting(row)}/></div> },
  ];
  return <div className="budget-index">
    <PageToolbar label="Presupuestos" context={`${active.length} presupuestos`} filters={<InputControl aria-label="Buscar presupuesto" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar presupuesto…" />}>
      <Button aria-label="Nuevo presupuesto" onClick={() => setCreating(true)}>{mobile ? "+ Nuevo" : "Nuevo presupuesto"}</Button>
    </PageToolbar>

    {mobile ? <section className="budget-mobile-index" aria-label="Presupuestos">
      <div className="budget-mobile-count" role="status">{rows.length} de {active.length} presupuestos</div>
      <ul className="budget-mobile-list">
        {rows.map(row=><li className="budget-mobile-card" key={row.id}>
          <div className="budget-mobile-row">
            <Button variant="ghost" className="budget-mobile-open" onClick={()=>onSelect(row.id)}>{row.name}</Button>
            <div className="budget-mobile-amount"><small>Asignado</small><strong>{money(row.limitCop)}</strong></div>
            <Button variant="ghost" iconOnly icon={<MoreVertical/>} aria-label={`Opciones de ${row.name}`} aria-expanded={options===row.id} aria-controls={`budget-options-${row.id}`} onClick={()=>setOptions(options===row.id?null:row.id)}/>
          </div>
          {options===row.id&&<div id={`budget-options-${row.id}`} className="budget-mobile-options" role="group" aria-label={`Acciones de ${row.name}`} onKeyDown={event=>{if(event.key==='Escape'){setOptions(null);event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[aria-expanded]')?.focus();}}}>
            <Button variant="ghost" icon={<Pencil/>} disabled={actions.busy} onClick={()=>{setOptions(null);setEditing(row);}}>Editar</Button>
            <Button variant="ghost" icon={<Copy/>} disabled={actions.busy} onClick={()=>{setOptions(null);setDuplicating(row);}}>Duplicar</Button>
            <Button variant="ghost" icon={<Trash2/>} disabled={actions.busy} onClick={()=>{setOptions(null);setDeleting(row);}}>Borrar</Button>
          </div>}
        </li>)}
      </ul>
      {!rows.length&&<p>{active.length ? 'No hay presupuestos con ese nombre.' : 'Crea tu primer presupuesto para comenzar.'}</p>}
    </section> : <>
      <Table label="Presupuestos" columns={columns} data={rows} rowKey={row => row.id} emptyMessage={active.length ? 'No hay presupuestos con ese nombre.' : 'Crea tu primer presupuesto para comenzar.'} />
      <p className="budget-index-note">El ejecutado incluye las categorías marcadas como completadas.</p>
    </>}
    {deleting&&<DeleteBudget row={deleting} actions={actions} onClose={()=>setDeleting(null)}/>}
    {sharing&&<ShareLink endpoint={'/budgets/'+sharing.id+'/share'} title={sharing.name} description="Cualquier persona con el enlace podrá ver el presupuesto actualizado y sus categorías. No incluye cuentas, tarjetas ni el detalle de movimientos." onClose={()=>setSharing(null)}/>}
  </div>;
}
