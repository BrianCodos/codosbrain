import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

test('importación Monymi atómica e idempotente conserva grupos y completados sin fabricar gastos', () => {
  const store = openStore(':memory:');
  try {
    const input = {
      idempotencyKey: 'import-test', sourceKey: 'monymi:sample', name: 'Ejemplo', limitCop: '1000',
      start: '2026-09-25', end: '2026-10-31',
      categories: [
        { name: 'Uno', group: 'Hogar', allocatedCop: '300', completed: true },
        { name: 'Dos', group: 'Otros', allocatedCop: '200', completed: false },
      ],
      expenses: [{ concept: 'Compra', category: 'Dos', amountCop: '50', date: '2026-09-25' }],
    };
    const saved = store.finance.write('monymi-import', input);
    assert.equal(store.finance.write('monymi-import', input).id, saved.id);
    const state = store.finance.state();
    assert.equal(state.budgets.length, 1);
    assert.equal(state.movements.length, 1);
    assert.equal(state.budgets[0].spentCop, '50');
    assert.equal(state.budgets[0].executedCop, '350');
    assert.equal(state.categories[0].group, 'Hogar');
    assert.equal(state.categories[0].completed, true);
    assert.equal(state.movements[0].date, '2026-09-25');
    assert.throws(() => store.finance.write('monymi-import', { ...input, idempotencyKey: 'different' }), /importado/);
    const before = store.finance.state();
    assert.throws(() => store.finance.write('monymi-import', {
      ...input, sourceKey: 'monymi:invalid', idempotencyKey: 'invalid',
      expenses: [...input.expenses, { ...input.expenses[0], category: 'Inexistente' }],
    }), /Categoría/);
    assert.deepEqual(store.finance.state(), before);
  } finally { store.close(); }
});

test('completar categoría modifica ejecución pero no el libro de gastos y rechaza versión obsoleta', () => {
  const store = openStore(':memory:');
  try {
    const b = store.finance.write('budgets', { name: 'Mes', limitCop: '500', start: '2026-10-01', end: '2026-10-31', idempotencyKey: 'b' });
    const c = store.finance.write('categories', { budgetId: b.id, name: 'Uno', group: 'Casa', allocatedCop: '100', idempotencyKey: 'c' });
    store.finance.write('category-status', { id: c.id, version: c.version, completed: true, idempotencyKey: 'done' });
    assert.equal(store.finance.state().budgets[0].executedCop, '100');
    assert.equal(store.finance.state().movements.length, 0);
    assert.equal(store.finance.state().categories[0].group, 'Casa');
    assert.throws(() => store.finance.write('category-status', { id: c.id, version: c.version, completed: false, idempotencyKey: 'stale' }), /cambió/);
    store.finance.write('category-status', { id: c.id, version: 2, completed: false, idempotencyKey: 'undo' });
    assert.equal(store.finance.state().budgets[0].executedCop, '0');
  } finally { store.close(); }
});
