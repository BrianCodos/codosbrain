import {InputControl, SelectControl} from './form-controls.tsx';
import { Cards } from './cards.tsx';
import { Button } from './ui.tsx';
import { PageToolbar } from './page-toolbar.tsx';
import { Table } from './data-table.tsx';
import { PaymentsWorkspace } from './payments-workspace.tsx';
import { accountMinor, copMinor } from './account-money.ts';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { FinanceRecord } from '../server/finance.ts';
import { pendingKey, request } from './api.ts';
import { BudgetWorkspace } from './budget-workspace.tsx';
import { MonymiWorkspace, MonymiBoundary } from './monymi-workspace.tsx';
import { DebtWorkspace } from './debt-workspace.tsx';
import { Investments } from './investments.tsx';
import { FinanceForm, type Field } from './finance-form.tsx';
import { BudgetIndex } from './budget-index.tsx';
import { ArchiveConfirmation, Empty, FinanceHeader, FinanceIcon, History, Metric, Progress, money, sum, type FinanceData, type FinanceActions } from './finance-ui.tsx';
import { dateKey } from './calendar-grid.ts';
import { MonthCalendar, MonthNavigation, CalendarLayout, CalendarAgendaHeader } from './month-calendar.tsx';
import { eventType } from '../shared/event-types.ts';
import { upcomingPreviewPayments } from './preview-payments.ts';
import { PaymentList } from './payment-list.tsx';
export { money } from './finance-ui.tsx';
export { FinanceForm, type Field } from './finance-form.tsx';
export type FinanceState = FinanceData;
type Editor = { page: string; title: string; operation: string; fields: Field[]; extra?: Record<string, unknown> };

export function Finance({ data, page, selectedBudget, onSelectBudget, onNavigate, onBusy, onOpenBilling, ...actions }: FinanceActions & {
  onOpenBilling?:()=>void; data: FinanceData; page: string; selectedBudget: string; onSelectBudget: (id: string) => void; onNavigate: (page: string) => void; onBusy?: (busy: boolean) => void;
}) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirmation, setConfirmation] = useState<FinanceRecord | null>(null);
  const [query, setQuery] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
  const [budgetFilter, setBudgetFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [movementKind, setMovementKind] = useState('expense');
  const [movementBudget, setMovementBudget] = useState('');
  const [month, setMonth] = useState(() => { const today = new Date(); return new Date(today.getFullYear(), today.getMonth(), 1); });
  const [day, setDay] = useState('');
  const accounts = data.accounts ?? [], movements = data.movements ?? [], debts = data.debts ?? [], calendar = data.calendar ?? [];
  const budgets = (data.budgets ?? []).filter(row => !row.archived);
  const budget = budgets.find(row => row.id === selectedBudget) ?? budgets[0];
  const choices = (rows: FinanceRecord[]) => rows.map(row => ({ id: row.id, name: row.name }));
  function edit(title: string, operation: string, fields: Field[], extra?: Record<string, unknown>) { setEditor({ page, title, operation, fields, extra }); }
  async function mutation(operation: string, body: Record<string, unknown>) {
    await actions.execute(async () => {
      const pending = pendingKey('/finance/' + operation, body);
      await request('/finance/' + operation, { ...body, idempotencyKey: pending.key });
      await actions.refresh(); pending.complete(); setConfirmation(null);
    });
  }
  function renderView(name: string, content: ReactNode) {
    if (name === 'Calendario de pagos') return page === name ? <section aria-label={name} className="finance-view">
      <PaymentsWorkspace onOpenBilling={onOpenBilling} onBusy={onBusy} renderObligations={controls => <MonymiBoundary fallback={<>{controls}{content}</>}><MonymiWorkspace data={data} page={name} selectedBudget={selectedBudget} onSelectBudget={onSelectBudget} onNavigate={onNavigate} actions={actions} calendarToolbar={controls} /></MonymiBoundary>} />
    </section> : null;
    const original = ['Resumen', 'Presupuestos', 'Cuentas', 'Archivados', 'Calendario de pagos'].includes(name);
    return <section hidden={page !== name} aria-label={name} className="finance-view">
      {name === 'Presupuestos' && !selectedBudget ? <BudgetIndex budgets={data.budgets ?? []} onSelect={onSelectBudget} actions={actions} /> : original ? <MonymiBoundary fallback={content}><MonymiWorkspace data={data} page={name} selectedBudget={selectedBudget}
        onSelectBudget={onSelectBudget} onNavigate={onNavigate} actions={actions} /></MonymiBoundary> : content}
    </section>;
  }
  function payment(row?: FinanceRecord) {
    edit('Registrar abono', 'payments', [
      { name: 'debtId', label: 'Deuda', options: debts.map(item => ({ id: item.id, name: `${item.creditor}: ${item.concept}` })), value: row?.id },
      { name: 'amountCop', label: 'Abono COP' }, { name: 'date', label: 'Fecha', type: 'date' },
      { name: 'accountId', label: 'Cuenta a debitar (opcional)', options: choices(accounts), optional: true },
    ]);
  }
  function obligation(value = day) {
    edit('Nueva obligación', 'calendar', [{ name: 'concept', label: 'Concepto / recordatorio' },
      { name: 'amountCop', label: 'Importe COP' }, { name: 'date', label: 'Vencimiento', type: 'date', value }]);
  }
  const visibleMovements = movements.filter(row =>
    (!query || `${row.concept} ${row.category}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'))) &&
    (!accountFilter || (row.accountId || 'unassigned') === accountFilter) && (!budgetFilter || (row.budgetId || 'unassigned') === budgetFilter) &&
    (!from || row.date >= from) && (!to || row.date <= to));
  const monthRows = calendar.filter(row => day ? row.date === day : row.date.startsWith(dateKey(month).slice(0, 7)));
  const movementFields: Field[] = [
    { name: 'concept', label: 'Concepto' }, { name: 'amountCop', label: 'Importe COP' }, { name: 'date', label: 'Fecha', type: 'date' },
    { name: 'category', label: 'Categoría', ...(movementBudget ? { options: (data.categories ?? []).filter(row => row.budgetId === movementBudget).map(row => ({ id: row.name, name: row.name })) } : {}) },
    { name: 'accountId', label: 'Cuenta (opcional)', options: choices(accounts), optional: true },
  ];
  return <div className="finance monymi-local">
    <div hidden={!(editor && editor.page === page)} className="finance-editor">
      <PageToolbar label={editor?.title ?? page} context={editor?.title}><Button className="secondary" disabled={actions.busy} onClick={() => setEditor(null)}>← Volver a {page.toLocaleLowerCase('es')}</Button></PageToolbar>
      {editor && editor.page === page && <>
        {editor.operation === 'movements' && <div className="editor-selectors"><label>Tipo<SelectControl disabled={actions.busy} value={movementKind} onChange={event => { setMovementKind(event.target.value); setMovementBudget(''); }}><option value="expense">Gasto</option><option value="income">Ingreso</option></SelectControl></label>
          {movementKind === 'expense' && <label>Presupuesto<SelectControl disabled={actions.busy} value={movementBudget} onChange={event => setMovementBudget(event.target.value)}><option value="">Sin asignar</option>{budgets.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</SelectControl></label>}</div>}
        <FinanceForm key={editor.operation + ':' + String(editor.extra?.id ?? '') + ':' + (editor.operation === 'movements' ? movementBudget + movementKind : '')}
          {...actions} {...editor} fields={editor.operation === 'movements' ? movementFields : editor.fields}
          extra={editor.operation === 'movements' ? { kind: movementKind, budgetId: movementBudget } : editor.extra}
          onSaved={() => setEditor(null)} />
        {editor.operation === 'payments' && <p className="muted">Con cuenta, el abono registra un gasto. Sin cuenta es informativo y no modifica saldos.</p>}
      </>}
    </div>
    <div hidden={!!editor && editor.page === page}>
      {renderView('Resumen', <>
        <FinanceHeader toolbar title="Tus finanzas, de un vistazo">
          <Button disabled={actions.busy} onClick={() => { onNavigate('Movimientos'); setEditor({ page: 'Movimientos', title: 'Registrar movimiento', operation: 'movements', fields: [] }); }}>+ Movimiento</Button>
        </FinanceHeader>
        <div className="finance-stats"><Metric label="Saldo de cuentas" value={copMinor(accounts.reduce((total, row) => total + accountMinor(row), 0n))} hint={`${accounts.length} cuentas locales`} accent />
          <Metric label="Deuda pendiente" value={money(sum(debts, 'remainingCop'))} hint={`${debts.length} deudas registradas`} />
          <Metric label="Gastos registrados" value={money(sum(movements.filter(row => row.kind === 'expense'), 'amountCop'))} hint="Historial completo" /></div>
        <div className="finance-overview-grid"><section className="panel overview-budget"><FinanceHeader title={budget?.name ?? 'Tu presupuesto'}>
          <Button className="text-button" disabled={actions.busy} onClick={() => onNavigate('Presupuestos')}>Ver presupuesto →</Button></FinanceHeader>
          {budget ? <><p className="metric">{money(BigInt(budget.limitCop) - BigInt(budget.executedCop ?? budget.spentCop))}<small>Disponible según ejecución</small></p>
            <Progress value={budget.executedCop ?? budget.spentCop} total={budget.limitCop} label="Ejecución del presupuesto activo" />
            {(data.categories ?? []).filter(row => row.budgetId === budget.id).slice(0, 6).map(row => <div className="overview-category" key={row.id}><span>{row.name}</span><strong>{money(row.allocatedCop)}</strong><Progress value={row.executedCop ?? row.spentCop} total={row.allocatedCop} label={row.name} /></div>)}</> : <Empty title="Tu primer presupuesto"><Button onClick={() => onNavigate('Presupuestos')}>Crear presupuesto</Button></Empty>}
        </section><section className="panel"><FinanceHeader title="Próximos pagos"><Button className="text-button" onClick={() => onNavigate('Calendario de pagos')}>Ver calendario →</Button></FinanceHeader>
          <PaymentList items={[...calendar.filter(row=>!row.attended).map(row=>({id:row.id,title:row.concept,date:row.date,amountCop:row.amountCop})), ...upcomingPreviewPayments().map(row=>({id:row.id,title:row.title,date:row.start,amountCop:row.amountCop}))].sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5)} />
        </section></div>
        <section className="panel"><FinanceHeader title="Últimos movimientos"><Button className="text-button" onClick={() => onNavigate('Movimientos')}>Ver todos →</Button></FinanceHeader><History onSupportsChanged={actions.refresh} rows={[...movements].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)} accounts={accounts} /></section>
      </>)}
      {renderView('Presupuestos', <BudgetWorkspace data={data} selectedId={selectedBudget} onSelect={onSelectBudget} {...actions} onArchive={setConfirmation} />)}
      {renderView('Movimientos', <>
        <PageToolbar label="Movimientos" filters={<div className="filters"><label>Buscar<InputControl type="search" placeholder="Concepto o categoría" value={query} onChange={event => setQuery(event.target.value)} /></label>
          <label>Cuenta<SelectControl value={accountFilter} onChange={event => setAccountFilter(event.target.value)}><option value="">Todas</option><option value="unassigned">Sin asignar</option>{accounts.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</SelectControl></label>
          <label>Presupuesto<SelectControl value={budgetFilter} onChange={event => setBudgetFilter(event.target.value)}><option value="">Todos</option><option value="unassigned">Sin asignar</option>{(data.budgets ?? []).map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</SelectControl></label>
          <label>Desde<InputControl type="date" value={from} onChange={event => setFrom(event.target.value)} /></label><label>Hasta<InputControl type="date" value={to} onChange={event => setTo(event.target.value)} /></label>
        </div>}><Button disabled={actions.busy} onClick={() => edit('Registrar movimiento', 'movements', [])}>+ Movimiento</Button></PageToolbar>
        <details className="panel expense-disclosure"><summary>Ingresar gasto</summary><MonymiBoundary fallback={<p>Usa el formulario de movimiento para importes de precisión extendida.</p>}>
          <MonymiWorkspace data={data} page="Registrar gasto" selectedBudget={selectedBudget} onSelectBudget={onSelectBudget} actions={actions} />
        </MonymiBoundary></details>
        <section className="panel"><History onSupportsChanged={actions.refresh} rows={visibleMovements} accounts={accounts} showSummary /></section>
      </>)}
      {renderView('Cuentas', <>
        <FinanceHeader toolbar title="Mis cuentas"><Button disabled={actions.busy} onClick={() => edit('Crear cuenta', 'accounts', [
          { name: 'name', label: 'Nombre' }, { name: 'type', label: 'Tipo', options: [{ id: 'cash', name: 'Efectivo' }, { id: 'debit', name: 'Débito' }, { id: 'bank_account', name: 'Cuenta bancaria' }, { id: 'other', name: 'Otra' }] }, { name: 'initialCop', label: 'Saldo inicial COP' },
        ])}>+ Nueva cuenta</Button></FinanceHeader>
        <div className="finance-stats"><Metric label="Dinero en cuentas" value={copMinor(accounts.reduce((total, row) => total + accountMinor(row), 0n))} hint="Saldo inicial + ingresos − gastos" accent /><Metric label="Fuentes de dinero" value={String(accounts.length)} hint="Registro manual, sin conexión bancaria" /></div>
        <div className="finance-card-grid">{accounts.map(row => <article className="panel account-card" key={row.id}>{row.institution === 'bancolombia' ? <img className="bank-logo" src="/banks/bancolombia.svg" alt="Bancolombia" /> : <span className="account-symbol"><FinanceIcon name="wallet" /></span>}<small>{{ cash: 'Efectivo', debit: 'Débito', bank_account: 'Cuenta bancaria', other: 'Otra' }[row.type as string]}</small><h3>{row.name}</h3><p className="metric">{copMinor(accountMinor(row))}</p>{row.statementEnd && <p>Extracto al {row.statementEnd} · •••• {row.last4}</p>}<Button className="secondary" onClick={() => { setAccountFilter(row.id); onNavigate('Movimientos'); }}>Ver movimientos →</Button></article>)}</div>
        {!accounts.length && <Empty title="Tus cuentas, en un solo lugar"><p>Añade una cuenta para registrar su saldo y vincular movimientos.</p></Empty>}
      </>)}
      {renderView('Mis tarjetas', <Cards rows={data.cards ?? []} accounts={accounts} onBusy={onBusy} save={async body => {const pending=pendingKey('/finance/cards',body);const saved=await request('/finance/cards',{...body,idempotencyKey:pending.key});await actions.refresh();pending.complete();return saved;}}/>)}
      {renderView('Deudas', <DebtWorkspace debts={debts} payments={data.payments ?? []} onBusy={onBusy} onPay={payment}
        onSave={async body => { const pending = pendingKey('/finance/debts', body); const saved = await request('/finance/debts', {...body,idempotencyKey:pending.key}); await actions.refresh(); pending.complete(); return saved; }}
        onEdit={row => edit('Editar deuda', 'debt-text', [{ name:'creditor', label:'Acreedor', value:row.creditor }, { name:'concept', label:'Concepto', value:row.concept }], {id:row.id,version:row.version})} />)}
      {renderView('Calendario de pagos', <>
        <PageToolbar label="Calendario de pagos" context={<MonthNavigation month={dateKey(month).slice(0,7)} disabled={actions.busy} onToday={setDay} onChange={key => { setMonth(new Date(key + '-01T12:00:00')); setDay(''); }}><Button disabled={actions.busy} onClick={() => obligation(day || undefined)}>Nueva obligación</Button></MonthNavigation>} />
        <CalendarLayout aside={<section className="calendar-agenda"><CalendarAgendaHeader day={day} onClear={() => setDay('')} />
          <Table label="Obligaciones" data={monthRows} rowKey={row => row.id} emptyMessage="No hay pagos registrados para este periodo." columns={[
            { key:'title', header:'Evento', filter:'text', value:row => row.concept, render:row => row.concept },
            { key:'date', header:'Fecha', filter:'date', value:row => row.date, render:row => row.date },
            { key:'amount', header:'Importe', filter:'number', align:'right', value:row => BigInt(row.amountCop), render:row => money(row.amountCop) },
            { key:'status', header:'Estado', filter:'text', value:row => row.attended ? 'Atendida' : 'Pendiente', render:row => row.attended ? 'Atendida' : 'Pendiente' },
            { key:'actions', header:'Acciones', render:row => <Button variant="ghost" size="sm" disabled={actions.busy} onClick={() => void mutation('attend', { id:row.id, version:row.version, attended:!row.attended })}>{row.attended ? 'Marcar pendiente' : 'Marcar atendida'}</Button> },
          ]} /></section>}>
          <MonthCalendar month={dateKey(month).slice(0,7)} selectedDay={day} disabled={actions.busy} onSelectDay={key => setDay(day === key ? '' : key)}
            itemsForDay={key => calendar.filter(row => row.date === key).map(row => ({ id:row.id, title:row.concept, typeLabel:eventType('bill').label, color:eventType('bill').color, completed:row.attended }))} />
        </CalendarLayout>
        <p className="finance-footnote">Marcar atendida no ejecuta un pago ni debita cuentas. Sin notificaciones automáticas.</p>
      </>)}
      {renderView('Inversiones', page === 'Inversiones' && <Investments positions={data.investments ?? []} snapshots={data.investmentSnapshots ?? []} onQuotesUpdated={() => { void actions.refresh().catch(() => {}); }} onManual={() => edit('Registrar posición', 'investments', [
          { name: 'symbol', label: 'Símbolo' }, { name: 'currency', label: 'Moneda', options: [{ id: 'COP', name: 'COP (pesos)' }, { id: 'USD', name: 'USD (centavos)' }] },
          { name: 'quantity', label: 'Cantidad de unidades enteras' }, { name: 'costMinor', label: 'Costo por unidad (pesos COP / centavos USD)' }, { name: 'valueMinor', label: 'Valoración por unidad (pesos COP / centavos USD)' },
        ])} onEdit={row => edit('Actualizar valoración', 'valuation', [{ name: 'valueMinor', label: `Valor por unidad (${row.currency === 'USD' ? 'centavos USD' : 'pesos COP'})`, value: row.valueMinor }], { id: row.id, version: row.version })} />)}
      {renderView('Archivados', <>
        <FinanceHeader toolbar title="Presupuestos archivados" />
        <div className="finance-card-grid">{(data.budgets ?? []).filter(row => row.archived).map(row => <article className="panel" key={row.id}><FinanceIcon name="folder" /><h3>{row.name}</h3><p>{row.start} — {row.end}</p><p className="metric">{money(row.limitCop)}</p><Button className="secondary" disabled={actions.busy} onClick={() => setConfirmation(row)}>Restaurar presupuesto</Button></article>)}</div>
        {!data.budgets?.some(row => row.archived) && <Empty title="Sin presupuestos archivados"><p>Los presupuestos que archives conservarán aquí sus categorías y movimientos.</p></Empty>}
      </>)}
    </div>
    {confirmation && <ArchiveConfirmation row={confirmation} busy={actions.busy} onClose={() => setConfirmation(null)}
      onConfirm={() => void mutation('archive', { id: confirmation.id, version: confirmation.version, archived: !confirmation.archived })} />}
  </div>;
}
