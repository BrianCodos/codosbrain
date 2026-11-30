import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

test('corregir texto de deuda preserva capital y abonos', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const debt = f.write('debts', { creditor: 'A', concept: 'Original', principalCop: '300', date: '2026-10-01', idempotencyKey: 'd' });
    f.write('payments', { debtId: debt.id, amountCop: '100', date: '2026-10-20', idempotencyKey: 'p' });
    f.write('debt-text', { id: debt.id, version: 1, creditor: 'B', concept: 'Corregido', idempotencyKey: 'edit' });
    assert.equal((f.state().debts[0] as any).concept, 'Corregido');
    assert.equal((f.state().debts[0] as any).principalCop, '300');
    assert.equal(f.state().debts[0].remainingCop, '200');
    assert.equal(f.state().payments.length, 1);
  } finally { store.close(); }
});

test('edición manual de asignación y valoración conserva identidades y detecta versiones obsoletas', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const budget = f.write('budgets', { name: 'Mes', limitCop: '1000', start: '2026-10-01', end: '2026-10-31', idempotencyKey: 'b' });
    const category = f.write('categories', { budgetId: budget.id, name: 'Comida', allocatedCop: '100', idempotencyKey: 'c' });
    const changed = f.write('categories', { id: category.id, version: 1, budgetId: budget.id, name: 'Comida', allocatedCop: '200', idempotencyKey: 'ce' });
    assert.equal(changed.id, category.id);
    assert.equal(f.state().categories.length, 1);
    const position = f.write('investments', { symbol: 'ABC', currency: 'USD', quantity: '2', costMinor: '100', valueMinor: '120', idempotencyKey: 'i' });
    f.write('valuation', { id: position.id, version: 1, valueMinor: '140', idempotencyKey: 'v' });
    assert.throws(() => f.write('valuation', { id: position.id, version: 1, valueMinor: '150', idempotencyKey: 'stale' }), /cambió/);
    assert.equal(f.state().investmentTotals.find(row => row.currency === 'USD')?.valueMinor, '280');
  } finally { store.close(); }
});

test('inversiones: cantidad entera y costos/valoraciones exactos, monedas separadas', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const position = { symbol: 'MANUAL', currency: 'USD', quantity: '3', costMinor: '123', valueMinor: '150', idempotencyKey: 'usd' };
    f.write('investments', position);
    f.write('investments', { ...position, currency: 'COP', quantity: '2', idempotencyKey: 'cop' });
    assert.throws(() => f.write('investments', { ...position, quantity: '0.5', idempotencyKey: 'fraction' }), /Importe/);
    const totals = (f.state() as any).investmentTotals;
    assert.equal(totals.find((row: any) => row.currency === 'USD').valueMinor, '450');
    assert.equal(totals.find((row: any) => row.currency === 'COP').valueMinor, '300');
    assert.equal(f.state().movements.length, 0);
  } finally { store.close(); }
});

test('calendario: atender obligación no crea un gasto ni un débito', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const reminder = f.write('calendar', { concept: 'Vencimiento', amountCop: '100', date: '2026-10-31', idempotencyKey: 'c' });
    f.write('attend', { id: reminder.id, version: 1, attended: true, idempotencyKey: 'attend' });
    assert.equal((f.state() as any).calendar[0].attended, true);
    assert.equal(f.state().movements.length, 0);
    assert.throws(() => f.write('calendar', { concept: 'Inválido', amountCop: '100', date: '2026-02-30', idempotencyKey: 'bad' }), /Fecha/);
  } finally { store.close(); }
});

test('deuda: abono atómico, rechazo de exceso y cuenta inválida, historial y retry', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const account = f.write('accounts', { name: 'Caja', type: 'cash', initialCop: '500', idempotencyKey: 'a' });
    const debt = f.write('debts', { creditor: 'Acreedor', concept: 'Préstamo', principalCop: '300', date: '2026-10-20', idempotencyKey: 'd' });
    const payment = { debtId: debt.id, amountCop: '100', date: '2026-10-20', accountId: account.id, idempotencyKey: 'p' };
    f.write('payments', payment);
    f.write('payments', payment);
    assert.throws(() => f.write('payments', { ...payment, amountCop: '201', idempotencyKey: 'over' }), /capital/);
    assert.throws(() => f.write('payments', { ...payment, accountId: 'foreign', idempotencyKey: 'foreign' }), /Cuenta/);
    f.write('payments', { ...payment, accountId: '', idempotencyKey: 'informational' });
    const state = f.state() as any;
    assert.equal(state.debts[0].remainingCop, '100');
    assert.equal(state.payments.length, 2);
    assert.equal(state.accounts[0].balanceCop, '400');
    assert.equal(state.movements.length, 1);
  } finally { store.close(); }
});

test('presupuesto: edición, categorías, ejecución, archivo e historia preservada', () => {
  const store = openStore(':memory:');
  const f = store.finance;
  try {
    const budget = f.write('budgets', { name: 'Octubre', limitCop: '500', start: '2026-10-01', end: '2026-10-31', idempotencyKey: 'p' });
    f.write('categories', { budgetId: budget.id, name: 'Comida', allocatedCop: '300', idempotencyKey: 'c' });
    const expense = { kind: 'expense', concept: 'Almuerzo', category: 'Comida', amountCop: '100', date: '2026-10-20', budgetId: budget.id, idempotencyKey: 'e' };
    f.write('movements', expense);
    assert.throws(() => f.write('movements', { ...expense, category: 'Ajena', idempotencyKey: 'bad' }), /Categoría/);
    const edited = f.write('budgets', { id: budget.id, version: 1, name: 'Mes', limitCop: '600', start: budget.start, end: budget.end, idempotencyKey: 'edit' });
    assert.throws(() => f.write('budgets', { ...edited, version: 1, idempotencyKey: 'stale' }), /cambió/);
    const archived = f.write('archive', { id: budget.id, version: 2, archived: true, idempotencyKey: 'archive' });
    assert.throws(() => f.write('movements', { ...expense, idempotencyKey: 'archived' }), /Presupuesto/);
    f.write('movements', expense);
    f.write('archive', { id: budget.id, version: archived.version, archived: false, idempotencyKey: 'restore' });
    const state = f.state() as any;
    assert.equal(state.budgets[0].spentCop, '100');
    assert.equal(state.categories[0].spentCop, '100');
    assert.equal(state.movements.length, 1);
  } finally { store.close(); }
});

test('cuentas y movimientos: saldo exacto, referencias y reintentos A B A', () => {
  const store = openStore(':memory:');
  try {
    const finance = (store as any).finance;
    const account = finance.write('accounts', { name: 'Caja', type: 'cash', initialCop: '1000', idempotencyKey: 'a' });
    const expense = { concept: 'Compra', amountCop: '200', category: 'General', date: '2026-10-20', kind: 'expense', accountId: account.id, idempotencyKey: 'm' };
    finance.write('movements', expense);
    finance.write('movements', { ...expense, kind: 'income', amountCop: '50', idempotencyKey: 'b' });
    finance.write('movements', expense);
    assert.equal(finance.state().accounts[0].balanceCop, '850');
    assert.equal(store.listExpenses().length, 1);
    assert.throws(() => finance.write('movements', { ...expense, accountId: 'foreign', idempotencyKey: 'bad' }), /Cuenta/);
    assert.equal(finance.state().movements.length, 2);
    assert.throws(() => finance.write('movements', { ...expense, amountCop: '0.1', idempotencyKey: 'bad' }), /Importe/);
  } finally { store.close(); }
});
