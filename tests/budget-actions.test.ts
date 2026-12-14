import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

test('duplicar presupuesto conserva grupos/asignaciones, reinicia completados y no copia gastos; retry y versiones', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const budget = f.write('budgets', { name: 'Original', limitCop: '500', start: '2026-10-01', end: '2026-10-31', idempotencyKey: 'b' });
    f.write('groups', { budgetId: budget.id, name: 'Vacío', idempotencyKey: 'g' });
    const cat = f.write('categories', { budgetId: budget.id, name: 'Comida', group: 'Casa', allocatedCop: '100', idempotencyKey: 'c' });
    f.write('category-status', { id: cat.id, version: 1, completed: true, idempotencyKey: 'done' });
    f.write('movements', { budgetId: budget.id, category: 'Comida', concept: 'Compra', amountCop: '50', kind: 'expense', date: '2026-10-01', idempotencyKey: 'expense' });
    const input = { id: budget.id, version: 1, name: 'Copia', start: '2026-11-01', end: '2026-11-30', idempotencyKey: 'copy' };
    const copy = f.write('duplicate-budget', input);
    assert.equal(f.write('duplicate-budget', input).id, copy.id);
    const state = f.state();
    assert.equal(state.budgets.length, 2);
    assert.equal(state.budgets.find(row => row.id === copy.id)?.executedCop, '0');
    assert.equal(state.movements.length, 1);
    assert.equal(state.categories.find(row => row.budgetId === copy.id)?.completed, false);
    assert.ok(state.groups.some(row => row.budgetId === copy.id && row.name === 'Vacío'));
    assert.throws(() => f.write('groups', { budgetId: budget.id, name: 'Casa', idempotencyKey: 'duplicate-group' }), /existe/);
    assert.throws(() => f.write('duplicate-budget', { ...input, version: 9, idempotencyKey: 'stale' }), /cambió/);
    assert.equal(f.state().budgets.length, 2);
  } finally { store.close(); }
});


test('permite crear y editar asignaciones por encima del presupuesto y ajustar su límite', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const budget = f.write('budgets', { name: 'Flexible', limitCop: '500', start: '2026-10-01', end: '2026-10-31', idempotencyKey: 'budget' });
    const category = f.write('categories', { budgetId: budget.id, name: 'Casa', allocatedCop: '600', idempotencyKey: 'category' });
    f.write('categories', { budgetId: budget.id, name: 'Viajes', allocatedCop: '200', idempotencyKey: 'second' });
    const edited = f.write('categories', { ...category, allocatedCop: '900', idempotencyKey: 'edit' });
    f.write('budgets', { ...budget, name: 'Flexible actualizado', limitCop: '400', idempotencyKey: 'lower' });
    const saved = f.state().budgets.find(row => row.id === budget.id);
    assert.equal(saved?.allocatedCop, '1100');
    assert.equal(saved?.limitCop, '400');
    assert.equal(saved?.executedCop, '0');
    assert.equal(edited.allocatedCop, '900');
    assert.throws(() => f.write('categories', { ...edited, allocatedCop: '-1', idempotencyKey: 'negative' }));
    assert.throws(() => f.write('categories', { budgetId: budget.id, name: 'Casa', allocatedCop: '0', idempotencyKey: 'duplicate' }), /duplicada/);
    assert.throws(() => f.write('categories', { ...category, allocatedCop: '1000', idempotencyKey: 'stale' }), /cambió/);
  } finally { store.close(); }
});
