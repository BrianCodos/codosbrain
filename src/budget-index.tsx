import { Button } from './ui.tsx';
import { useState } from 'react';
import type { FinanceRecord } from '../server/finance.ts';
import { FinanceForm } from './finance-form.tsx';
import { money, type FinanceActions } from './finance-ui.tsx';
import { Table, type TableColumn } from './data-table.tsx';
import { Eye, Pencil } from 'lucide-react';
import { PageToolbar } from './page-toolbar.tsx';

export function BudgetIndex({ budgets, onSelect, actions }: {
  budgets: FinanceRecord[]; onSelect: (id: string) => void; actions: FinanceActions;
}) {
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<FinanceRecord | null>(null);
  const active = budgets.filter(row => !row.archived);
  const rows = active.filter(row => row.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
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
    { key: 'actions', header: 'Acciones', align: 'center', render: row => <div className="ui-table-actions"><Button variant="ghost" size="sm" iconOnly icon={<Eye size={16} />} aria-label={`Abrir ${row.name}`} title="Abrir" onClick={() => onSelect(row.id)} /><Button variant="ghost" size="sm" iconOnly icon={<Pencil size={16} />} aria-label={`Editar ${row.name}`} title="Editar" disabled={actions.busy} onClick={() => setEditing(row)} /></div> },
  ];
  return <div className="budget-index">
    <PageToolbar label="Presupuestos" context={`${active.length} presupuestos`}>
      <Button onClick={() => setCreating(true)}>Nuevo presupuesto</Button>
    </PageToolbar>
    <label className="budget-index-search">Buscar presupuesto<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar por nombre…" /></label>
    <Table label="Presupuestos" columns={columns} data={rows} rowKey={row => row.id} emptyMessage={active.length ? 'No hay presupuestos con ese nombre.' : 'Crea tu primer presupuesto para comenzar.'} />
    <p className="budget-index-note">El ejecutado incluye las categorías marcadas como completadas.</p>
  </div>;
}
