import {InputControl, SelectControl} from './form-controls.tsx';
import { Button } from './ui.tsx';
import { Table } from './data-table.tsx';
import { useState, useRef, useEffect } from 'react';
import type { FinanceRecord } from '../server/finance.ts';
import { FinanceForm, type Field } from './finance-form.tsx';
import { pendingKey, request } from './api.ts';
import { Empty, FinanceHeader, History, Metric, Progress, money, ratio, sum, type FinanceActions, type FinanceData } from './finance-ui.tsx';

type Props = FinanceActions & { data: FinanceData; selectedId: string; onSelect: (id: string) => void; onArchive: (row: FinanceRecord) => void };
type Editor = { kind: 'budget' | 'category' | 'expense' | 'group' | 'duplicate'; row?: FinanceRecord } | null;

// Adapted from Monymi BudgetView: active budget, action pages, four views,
// collapsible groups and category history. Persistence stays in CodosBrain.
export function BudgetWorkspace({ data, selectedId, onSelect, onArchive, ...actions }: Props) {
  const active = (data.budgets ?? []).filter(row => !row.archived);
  const budget = active.find(row => row.id === selectedId) ?? active[0];
  const [view, setView] = useState('Card');
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<Editor>(null);
  const backTarget = useRef<HTMLButtonElement>(null);
  useEffect(() => { setEditor(null); }, [budget?.id]);
  const categories = (data.categories ?? []).filter(row => row.budgetId === budget?.id);
  const movements = (data.movements ?? []).filter(row => row.budgetId === budget?.id);
  const groups = [...new Set([...(data.groups ?? []).filter(row => row.budgetId === budget?.id).map(row => row.name), ...categories.map(row => row.group || 'Sin grupo')])];
  const filtered = categories.filter(row => `${row.name} ${row.group ?? ''}`.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es')));
  const common = { ...actions, onSaved: (row: FinanceRecord) => { setEditor(null); if (editor?.kind === 'budget' || editor?.kind === 'duplicate') onSelect(row.id); } };
  function open(kind: NonNullable<Editor>['kind'], row?: FinanceRecord) { setEditor({ kind, row }); }
  async function toggleCategory(row: FinanceRecord) {
    await actions.execute(async () => {
      const body = { id: row.id, version: row.version, completed: !row.completed };
      const pending = pendingKey('/finance/category-status', body);
      await request('/finance/category-status', { ...body, idempotencyKey: pending.key });
      await actions.refresh(); pending.complete();
    });
  }
  if (editor) {
    const isBudget = editor.kind === 'budget', row = editor.row;
    let fields: Field[] = [], operation = '', extra: Record<string, unknown> = {}, title = '';
    if (isBudget || editor.kind === 'duplicate') {
      title = editor.kind === 'duplicate' ? 'Duplicar presupuesto' : row ? 'Editar presupuesto' : 'Crear presupuesto';
      operation = editor.kind === 'duplicate' ? 'duplicate-budget' : 'budgets';
      extra = editor.kind === 'duplicate' ? { id: budget.id, version: budget.version } : row ? { id: row.id, version: row.version } : {};
      fields = [{ name: 'name', label: 'Nombre', value: editor.kind === 'duplicate' ? `${budget.name} (copia)` : row?.name },
        ...(editor.kind === 'duplicate' ? [] : [{ name: 'limitCop', label: 'Presupuesto total COP', value: row?.limitCop }]),
        { name: 'start', label: 'Inicio', type: 'date', value: row?.start }, { name: 'end', label: 'Fin', type: 'date', value: row?.end }];
    } else if (editor.kind === 'category') {
      title = row ? 'Editar categoría' : 'Crear categoría'; operation = 'categories';
      extra = { budgetId: budget.id, ...(row ? { id: row.id, version: row.version, name: row.name } : {}) };
      fields = [...(row ? [] : [{ name: 'name', label: 'Nombre de categoría' }]),
        { name: 'allocatedCop', label: 'Asignación COP', value: row?.allocatedCop },
        { name: 'group', label: 'Grupo (nombre)', value: row?.group ?? '', optional: true }];
    } else if (editor.kind === 'group') {
      title = 'Crear grupo'; operation = 'groups'; extra = { budgetId: budget.id };
      fields = [{ name: 'name', label: 'Nombre del grupo' }];
    } else {
      title = 'Registrar gasto'; operation = 'movements'; extra = { kind: 'expense', budgetId: budget.id };
      fields = [{ name: 'concept', label: 'Concepto' }, { name: 'amountCop', label: 'Importe COP' },
        { name: 'category', label: 'Categoría', options: categories.map(category => ({ id: category.name, name: category.name })), value: row?.name },
        { name: 'date', label: 'Fecha', type: 'date' },
        { name: 'accountId', label: 'Cuenta (opcional)', options: (data.accounts ?? []).map(account => ({ id: account.id, name: account.name })), optional: true }];
    }
    return <section className="finance-editor" aria-label={title}>
      <Button className="secondary" disabled={actions.busy} onClick={() => { setEditor(null); requestAnimationFrame(() => backTarget.current?.focus()); }}>Volver al presupuesto</Button>
      <p className="muted editor-context">{budget?.name ?? 'Mis presupuestos'} · {editor.kind === 'duplicate' ? 'Copia categorías y grupos; no copia gastos ni estados completados.' : 'Tu borrador se conserva al volver.'}</p>
      <FinanceForm key={`${operation}:${row?.id ?? budget?.id ?? 'new'}`} {...common} title={title} operation={operation} fields={fields} extra={extra} />
    </section>;
  }
  if (!budget) return <Empty title="No tienes presupuestos"><p>Crea tu primer presupuesto para organizar tus gastos.</p><Button onClick={() => open('budget')} disabled={actions.busy}>Crear presupuesto</Button></Empty>;
  const execution = BigInt(budget.executedCop ?? budget.spentCop), allocated = sum(categories, 'allocatedCop');
  const history = movements.filter(row => `${row.concept} ${row.category}`.toLocaleLowerCase('es').includes(search.toLocaleLowerCase('es')));
  return <div className="budget-workspace">
    <FinanceHeader toolbar title={budget.name} context={<h2>{budget.name}</h2>}>
      <label className="sr-only" htmlFor="active-budget">Presupuesto activo</label>
      <SelectControl id="active-budget" aria-label="Presupuesto activo" value={budget.id} disabled={actions.busy} onChange={event => onSelect(event.target.value)}>
        {active.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </SelectControl>
      <details className="finance-menu"><summary aria-label="Opciones del presupuesto">•••</summary><div>
        <Button className="secondary" disabled={actions.busy} onClick={() => open('budget', budget)}>Editar presupuesto</Button>
        <Button className="secondary" disabled={actions.busy} onClick={() => open('duplicate')}>Duplicar presupuesto</Button>
        <Button className="secondary" disabled={actions.busy} onClick={() => onArchive(budget)}>Archivar presupuesto</Button>
        <Button className="secondary" disabled={actions.busy} onClick={() => open('budget')}>Nuevo presupuesto</Button>
      </div></details>
    </FinanceHeader>
    <div className="finance-stats budget-stats">
      <Metric label="Asignado" value={money(budget.limitCop)} accent />
      <Metric label="Ejecutado" value={money(execution)} hint={`Gastos registrados: ${money(budget.spentCop)}`} />
      <Metric label="Disponible" value={money(BigInt(budget.limitCop) - execution)} />
      <Metric label="Categorizado" value={money(allocated)} hint={`Sin asignar: ${money(BigInt(budget.limitCop) - allocated)}`} />
    </div>
    <div className="budget-overall-progress"><span>Progreso de ejecución</span><strong>{ratio(execution, allocated).toLocaleString('es-CO')} %</strong>
      <Progress value={execution} total={allocated} label="Progreso de ejecución del presupuesto" /></div>
    <div className="budget-controls"><div className="finance-actions">
      <Button ref={backTarget} disabled={actions.busy || !categories.length} onClick={() => open('expense')}>+ Gasto</Button>
      <Button className="secondary" disabled={actions.busy} onClick={() => open('category')}>+ Categoría</Button>
      <Button className="secondary" disabled={actions.busy} onClick={() => open('group')}>+ Grupo</Button>
    </div><div className="view-switch" role="group" aria-label="Vista de presupuesto">
      {['Card', 'Tabla', 'Gráfica', 'Historial'].map(name => <Button key={name} aria-pressed={view === name} onClick={() => setView(name)}>{name}</Button>)}
    </div></div>
    <label className="finance-search">Buscar en {view === 'Historial' ? 'historial' : 'categorías'}<InputControl type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar por nombre o grupo…" /></label>
    {view === 'Card' && <div className="monymi-groups">{groups.map((group, index) => {
      const rows = filtered.filter(row => (row.group || 'Sin grupo') === group);
      if (!rows.length && search) return null;
      return <details className="monymi-group" key={group} open={!!search || undefined}>
        <summary><span className={`group-symbol tone-${index % 4}`} aria-hidden="true">▤</span><strong>{group}</strong><span className="group-count">{rows.length} categorías</span>
          <span className="group-amount">{money(sum(rows, 'executedCop'))} <small>de {money(sum(rows, 'allocatedCop'))}</small></span>
          <Progress value={sum(rows, 'executedCop')} total={sum(rows, 'allocatedCop')} label={`Ejecución de ${group}`} /><span className="chevron" aria-hidden="true">⌄</span>
        </summary><div className="category-grid">{rows.map(row => <article className={`category-card${row.completed ? ' completed' : ''}`} key={row.id}>
          <div className="category-title"><h3>{row.name}</h3><Button className="icon-button" disabled={actions.busy} aria-label={`Editar ${row.name}`} onClick={() => open('category', row)}>✎</Button></div>
          <strong className="category-allocation">{money(row.allocatedCop)}</strong>
          <Progress value={row.executedCop ?? row.spentCop} total={row.allocatedCop} label={`Progreso de ${row.name}`} />
          <p>{money(row.spentCop)} registrados <span className="muted">/ {money(row.allocatedCop)}</span></p>
          <div className="category-actions"><Button className="secondary" aria-pressed={!!row.completed} disabled={actions.busy} onClick={() => void toggleCategory(row)}>{row.completed ? '✓ Completada' : 'Completar'}</Button>
            <Button className="secondary" disabled={actions.busy} onClick={() => open('expense', row)}>+ Gasto</Button></div>
          <details className="category-history"><summary>Ver movimientos</summary><History onSupportsChanged={actions.refresh} rows={movements.filter(item => item.category === row.name)} accounts={data.accounts} /></details>
        </article>)}{!rows.length && <p className="muted">Este grupo aún no tiene categorías. Usa «+ Categoría» y escribe el nombre del grupo.</p>}</div>
      </details>;
    })}{!groups.length && <Empty title="Organiza tu primer grupo"><p>Añade categorías para distribuir tu presupuesto.</p></Empty>}</div>}
    {view === 'Tabla' && <Table label="Categorías" data={filtered} rowKey={row => row.id} columns={[
      { key: 'name', header: 'Categoría', value: row => row.name, filter: 'text', render: row => <Button variant="ghost" onClick={() => open('category', row)} disabled={actions.busy}>{row.name}</Button> },
      { key: 'group', header: 'Grupo', value: row => row.group || 'Sin grupo', filter: 'text', render: row => row.group || 'Sin grupo' },
      { key: 'assigned', header: 'Asignado', value: row => BigInt(row.allocatedCop), filter: 'number', align: 'right', render: row => money(row.allocatedCop) },
      { key: 'spent', header: 'Registrado', value: row => BigInt(row.spentCop), filter: 'number', align: 'right', render: row => money(row.spentCop) },
      { key: 'executed', header: 'Ejecutado', value: row => BigInt(row.executedCop ?? row.spentCop), filter: 'number', align: 'right', render: row => money(row.executedCop ?? row.spentCop) },
      { key: 'status', header: 'Estado', value: row => row.completed ? 'Completada' : 'En curso', filter: 'text', render: row => row.completed ? 'Completada' : 'En curso' },
    ]} />}
    {view === 'Gráfica' && <section className="finance-chart panel"><h3>Asignación por grupo</h3><div role="img" aria-label="Asignación por grupo">{groups.map((group, index) => {
      const total = sum(filtered.filter(row => (row.group || 'Sin grupo') === group), 'allocatedCop');
      return <div className="chart-row" key={group}><span>{group}</span><div className="chart-track"><div className={`tone-${index % 4}`} style={{ width: `${Math.min(100, ratio(total, allocated))}%` }} /></div><strong>{money(total)}</strong></div>;
    })}</div><p className="muted">Asignaciones de categorías; no representan gastos adicionales.</p></section>}
    {view === 'Historial' && <History onSupportsChanged={actions.refresh} rows={history} accounts={data.accounts} />}
    <details className="finance-explanation"><summary>Cómo se calcula este presupuesto</summary><p>Ejecutado incluye al menos la asignación de las categorías completadas. Completarlas no registra gastos ni debita cuentas. Los gastos registrados corresponden al historial.</p>
      {budget.source && <p>{budget.source}. {budget.periodNote}</p>}</details>
  </div>;
}
