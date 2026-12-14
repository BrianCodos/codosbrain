import {ActionControl} from './form-controls.tsx';
import { Component, useState, useRef, type ReactNode } from 'react';
import { accountMinor, inputMinor } from './account-money.ts';
import { BudgetView } from './monymi/components/BudgetView.tsx';
import { ExpenseView } from './monymi/components/ExpenseView.tsx';
import { MoneySourcesView } from './monymi/components/MoneySourcesView.tsx';
import { HomeView } from './monymi/components/HomeView.tsx';
import { ArchivedBudgetsView } from './monymi/components/ArchivedBudgetsView.tsx';
import { PaymentCalendarView } from './monymi/components/PaymentCalendarView.tsx';
import type { Reminder } from './monymi/types.ts';
import { ConfirmProvider } from './monymi/contexts/ConfirmContext.tsx';
import { NotificationProvider } from './monymi/contexts/NotificationContext.tsx';
import { toMonymiBudgets, toMonymiAccounts, exactDisplayNumber } from './monymi-adapter.ts';
import { request, pendingKey } from './api.ts';
import {uploadExpenseSupport} from './expense-supports.tsx';
import { FinanceForm } from './finance-form.tsx';
import type { FinanceActions, FinanceData } from './finance-ui.tsx';

export class MonymiBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <><p role="status">Vista de precisión extendida activada para conservar tus importes exactos.</p>{this.props.fallback}</> : this.props.children; }
}

export function MonymiWorkspace({ data, selectedBudget, onSelectBudget, actions, page = 'Presupuestos', onNavigate, calendarToolbar }: {
  data: FinanceData; selectedBudget: string; onSelectBudget: (id: string) => void; actions: FinanceActions; page?: string; onNavigate?: (page: string) => void; calendarToolbar?: ReactNode;
}) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const currentData=useRef(data);currentData.current=data;
  const budgets = toMonymiBudgets(data);
  const accounts = toMonymiAccounts(data);
  const investmentCop = exactDisplayNumber((data.investmentTotals ?? []).find(r => r.currency === 'COP')?.valueMinor ?? '0');
  const investmentUsd = exactDisplayNumber((data.investmentTotals ?? []).find(r => r.currency === 'USD')?.valueMinor ?? '0') / 100;
  if (investmentUsd > Number.MAX_SAFE_INTEGER / 10000) throw new Error('La valoración requiere precisión extendida.');
  exactDisplayNumber((data.accounts ?? []).filter(a => a.type !== 'credit').reduce((total, a) => total + accountMinor(a), BigInt(investmentCop) * 100n).toString());
  const principal = (data.debts ?? []).reduce((n, d) => n + BigInt(d.principalCop), 0n);
  const remaining = (data.debts ?? []).reduce((n, d) => n + BigInt(d.remainingCop), 0n);
  const summary = { debtMetrics: { totalOriginal: exactDisplayNumber(String(principal)), totalRemaining: exactDisplayNumber(String(remaining)), totalPaid: exactDisplayNumber(String(principal - remaining)) },
    debtCount: (data.debts ?? []).length, investmentCount: (data.investments ?? []).length, investmentCop, investmentUsd,
    reminders: (data.calendar ?? []).map(r => ({ id: r.id, userId: 'local', title: r.concept, type: 'one_time' as const,
      specificDate: r.date, specificTime: r.time ?? '12:00', notifyTimeBeforeMinutes: 0, isActive: true, isPayment: r.isPayment ?? true,
      categoryId: r.categoryId, moneySourceId: r.accountId,
      isPaid: r.attended, amount: exactDisplayNumber(r.amountCop), nextNotificationAt: r.date + 'T12:00:00', createdAt: r.createdAt })) };
  const active = budgets.find(b => b.id === selectedBudget && !b.isArchived) ?? budgets.find(b => !b.isArchived);
  const record = (kind: string, id: string) => {
    const row = (currentData.current[kind] ?? []).find(r => r.id === id);
    if (!row) throw new Error('Registro no disponible; actualiza la página.');
    return row;
  };
  const amount = (value: number) => {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Usa un importe entero exacto en COP.');
    return String(value);
  };
  async function save(operation: string, body: Record<string, unknown>) {
    setError(''); setSaving(true);
    try {
      const pending = pendingKey('/finance/' + operation, body);
      const result = await request<{ id: string }>('/finance/' + operation, { ...body, idempotencyKey: pending.key });
      await actions.refresh(); pending.complete();
      return result;
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); throw e; }
    finally { setSaving(false); }
  }
  function run(operation: string, body: Record<string, unknown>) { void save(operation, body).catch(() => {}); }
  const unavailable = async () => { throw new Error('Esta acción no está disponible en el modo local.'); };
  async function calendarEntry(input: Partial<Reminder>, id?: string) {
    if (input.type !== 'one_time') throw new Error('Recurrencia no disponible en modo local.');
    const current = id ? record('calendar', id) : undefined;
    await save('calendar-entry', { id, version: current?.version, concept: input.title, date: input.specificDate,
      time: input.specificTime ?? '08:00', amountCop: amount(input.amount ?? 0), isPayment: Boolean(input.isPayment),
      attended: Boolean(input.isPaid), categoryId: input.categoryId ?? current?.categoryId ?? '', accountId: input.moneySourceId ?? '' });
  }
  function groupName(budgetId: string, groupId?: string) {
    return budgets.find(b => b.id === budgetId)?.categoryGroups?.find(g => g.id === groupId)?.name ?? '';
  }
  async function addExpense(budgetId: string, categoryId: string, value: number, description: string, _manual: boolean,
    accountId?: string, file?: File | null, date?: string) {
    const fileIds=file?[(await uploadExpenseSupport(file)).id]:[];
    await save('movements', { budgetId, category: record('categories', categoryId).name, amountCop: amount(value),
      concept: description, kind: 'expense',fileIds, accountId: accountId ?? '', date: date ?? new Date().toLocaleDateString('en-CA') });
  }
  async function uploadReceipt(_budgetId:string,id:string,file:File){
    const doc=await uploadExpenseSupport(file),current=record('movements',id);
    if(current.fileIds?.includes(doc.id))return;
    await save('expense-supports',{id,version:current.version,fileIds:[...(current.fileIds??[]),doc.id]});
  }
  return <div className="monymi-app dark">
    <NotificationProvider><ConfirmProvider>
      {error && <p role="alert" className="text-rose-300 mb-4">{error}</p>}
      {creating ? <div className="local-budget-form"><FinanceForm title="Nuevo presupuesto" operation="budgets" fields={[
        { name: 'name', label: 'Nombre' }, { name: 'limitCop', label: 'Presupuesto total COP' },
        { name: 'start', label: 'Inicio', type: 'date' }, { name: 'end', label: 'Fin', type: 'date' },
      ]} {...actions} onSaved={row => { onSelectBudget(row.id); setCreating(false); }} /></div> :
      <fieldset disabled={saving} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      {page === 'Resumen' ? <HomeView movements={(data.movements ?? []).map(r => ({id:r.id,concept:r.concept,date:r.date,kind:r.kind,amountCop:r.amountCop}))} onOpenMovements={() => onNavigate?.('Movimientos')} budgets={budgets} onSelectBudget={onSelectBudget} summary={summary} activeBudget={active} moneySources={accounts}
        debtRows={(data.debts ?? []).map(d => ({ id: d.id, creditor: d.creditor, concept: d.concept, remaining: exactDisplayNumber(d.remainingCop) }))}
        onOpenAddExpense={() => onNavigate?.('Movimientos')}
        onChangeView={view => onNavigate?.(({ budgets: 'Presupuestos', 'payment-calendar': 'Calendario de pagos', 'money-sources': 'Cuentas', debts: 'Deudas', investments: 'Inversiones' } as Record<string,string>)[view] ?? 'Resumen')} /> :
      page === 'Cuentas' ? <MoneySourcesView moneySources={accounts} budgets={budgets} investmentCop={investmentCop} investmentUsd={investmentUsd}
        onAddMoneySource={async a => { await save('accounts', { name: a.name, type: a.type, initialMinor: inputMinor(a.balance ?? 0), budgetCop: amount(a.budget ?? 0), interestRate: String(a.interestRate ?? 0) }); }}
        onEditMoneySource={async (id, a) => { await save('edit-account', { id, version: record('accounts', id).version, name: a.name, type: a.type,
          balanceMinor: inputMinor(a.balance ?? 0), budgetCop: amount(a.budget ?? 0), interestRate: String(a.interestRate ?? 0) }); }} onDeleteMoneySource={async id=>{await save('remove-record',{scope:'accounts',id,version:record('accounts',id).version});}} /> :
      page === 'Calendario de pagos' ? <>
        <PaymentCalendarView toolbarActions={calendarToolbar} moneySources={accounts} api={{ reminders: summary.reminders,
          categories: (data.calendarCategories ?? []).map(c => ({ id: c.id, userId: 'local', name: c.name, color: c.color, createdAt: c.createdAt })),
          addReminder: input => calendarEntry(input), updateReminder: (id, input) => calendarEntry(input, id),
          deleteReminder: async id=>{await save('remove-record',{scope:'calendar',id,version:record('calendar',id).version});}, shareReminder: unavailable, unshareReminder: unavailable, deleteCategory: async id=>{await save('remove-record',{scope:'calendarCategories',id,version:record('calendarCategories',id).version});},
          addCategory: async (name, color) => { const result = await save('calendar-category', { name, color }); return result.id; },
          updateCategory: async (id, name, color) => { await save('calendar-category', { id, version: record('calendarCategories', id).version, name, color }); },
        }} />
      </> : page === 'Archivados' ? <ArchivedBudgetsView budgets={budgets} onUnarchive={id => run('archive', { id, version: record('budgets', id).version, archived: false })} onDelete={async id=>{await save('remove-record',{scope:'budgets',id,version:record('budgets',id).version});}} /> :
      page === 'Registrar gasto' ? <ExpenseView budgets={budgets.filter(b => !b.isArchived)} activeBudgetId={active?.id ?? ''}
        moneySources={accounts} onAddExpense={addExpense} /> :
      <BudgetView budgets={budgets.filter(b => !b.isArchived)} activeBudgetId={active?.id ?? ''}
        moneySources={accounts} onSetActiveBudget={onSelectBudget} onOpenCreateBudget={() => setCreating(true)}
        onAddGlobalBudget={() => setCreating(true)}
        onEditGlobalBudget={async (id, name, total) => { const b = record('budgets', id); await save('budgets', {
          id, name, version: b.version, limitCop: total === undefined ? b.limitCop : amount(total), start: b.start, end: b.end }); }}
        onDuplicateGlobalBudget={async (id, name) => { const b = record('budgets', id); const result = await save('duplicate-budget', {
          id, version: b.version, name: name || b.name + ' (copia)', start: b.start, end: b.end }); onSelectBudget(result.id); }}
        onToggleArchive={(id, archived) => run('archive', { id, archived, version: record('budgets', id).version })}
        onAddCategory={async (budgetId, name, value, groupId) => { await save('categories', {
          budgetId, name, allocatedCop: amount(value), group: groupName(budgetId, groupId) }); }}
        onEditCategory={async (budgetId, id, name, value, groupId) => { await save('categories', {
          budgetId, id, version: record('categories', id).version, name, allocatedCop: amount(value), group: groupName(budgetId, groupId) }); }}
        onToggleCategoryCompleted={(_budgetId, id) => { const c = record('categories', id); run('category-status', { id, version: c.version, completed: !c.completed }); }}
        onReorderCategories={(budgetId, categories) => run('category-order', { budgetId, ids: categories.map(c => c.id) })}
        onReorderCategoryGroups={(budgetId, groups) => run('group-layout', { budgetId, names: groups.map(g => g.name) })}
        onAddCategoryGroup={async (budgetId, name, color, icon) => { await save('groups', { budgetId, name, color, icon }); }}
        onEditCategoryGroup={async (budgetId, id, name, color, icon) => { await save('edit-group', {
          budgetId, originalName: groupName(budgetId, id), name, color, icon }); }}
        onAddExpense={addExpense}
        onEditExpenseDetails={async (_budgetId, id, updates) => { const m = record('movements', id); await save('edit-movement', {
          id, version: m.version, concept: updates.description ?? m.concept,
          amountCop: updates.amount === undefined ? m.amountCop : amount(updates.amount), accountId: updates.moneySourceId ?? '' }); }}
        onDeleteGlobalBudget={async id=>{await save('remove-record',{scope:'budgets',id,version:record('budgets',id).version});}} onDeleteCategory={async (_budgetId,id)=>{await save('remove-record',{scope:'categories',id,version:record('categories',id).version});}} onDeleteCategoryGroup={async (budgetId,id)=>{const name=groupName(budgetId,id);const group=(currentData.current.groups??[]).find(row=>row.budgetId===budgetId&&row.name===name);await save('remove-group',{budgetId,name,version:group?.version});}}
        onDeleteExpense={(_budgetId,id)=>run('delete-expense',{id,version:record('movements',id).version})} onUploadReceipt={uploadReceipt} onRemoveReceipt={async(_budgetId,id)=>{const current=record('movements',id);await save('expense-supports',{id,version:current.version,fileIds:[]});}}
        onShareBudget={unavailable} onUnshareBudget={unavailable}
      />}
      </fieldset>}
      {creating && <ActionControl onClick={() => setCreating(false)}>Volver a presupuestos</ActionControl>}
    </ConfirmProvider></NotificationProvider>
  </div>;
}
