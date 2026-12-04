import {InputControl} from './form-controls.tsx';
import { Button } from './ui.tsx';
import { useState, useEffect, useRef } from 'react';
import type { FinanceRecord } from '../server/finance.ts';
import { FinanceForm } from './finance-form.tsx';
import { money, type FinanceActions } from './finance-ui.tsx';
import { Table, type TableColumn } from './data-table.tsx';
import { Eye, Pencil, Copy, Trash2, Share2 } from 'lucide-react';
import { PageToolbar } from './page-toolbar.tsx';
import { ShareLink } from './share-link.tsx';
import {pendingKey,request} from './api.ts';

function DeleteBudget({row,actions,onClose}:{row:FinanceRecord;actions:FinanceActions;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),cancel=useRef<HTMLButtonElement>(null);useEffect(()=>{dialog.current?.showModal();cancel.current?.focus();},[]);
 return <dialog ref={dialog} className="archive-confirm panel" aria-label={'Borrar '+row.name} onCancel={e=>{e.preventDefault();if(!actions.busy)onClose();}}><h3>Borrar {row.name}</h3><p>Se retirará de la lista activa. Podrás recuperarlo desde Archivados con sus categorías y movimientos.</p><div className="finance-actions"><Button disabled={actions.busy} onClick={()=>void actions.execute(async()=>{const body={id:row.id,version:row.version,archived:true};const pending=pendingKey('/finance/archive',body);await request('/finance/archive',{...body,idempotencyKey:pending.key});pending.complete();await actions.refresh();onClose();})}>Borrar presupuesto</Button><Button ref={cancel} variant="secondary" disabled={actions.busy} onClick={onClose}>Cancelar</Button></div></dialog>;
}

export function BudgetIndex({ budgets, onSelect, actions }: {
  budgets: FinanceRecord[]; onSelect: (id: string) => void; actions: FinanceActions;
}) {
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
      <Button onClick={() => setCreating(true)}>Nuevo presupuesto</Button>
    </PageToolbar>

    <Table label="Presupuestos" columns={columns} data={rows} rowKey={row => row.id} emptyMessage={active.length ? 'No hay presupuestos con ese nombre.' : 'Crea tu primer presupuesto para comenzar.'} />
    <p className="budget-index-note">El ejecutado incluye las categorías marcadas como completadas.</p>
    {deleting&&<DeleteBudget row={deleting} actions={actions} onClose={()=>setDeleting(null)}/>}
    {sharing&&<ShareLink endpoint={'/budgets/'+sharing.id+'/share'} title={sharing.name} description="Cualquier persona con el enlace podrá ver el presupuesto actualizado y sus categorías. No incluye cuentas, tarjetas ni el detalle de movimientos." onClose={()=>setSharing(null)}/>}
  </div>;
}
