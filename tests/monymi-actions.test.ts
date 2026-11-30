import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

test('edición Monymi conserva el historial al renombrar categoría y recalcula saldo al editar gasto', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const b = f.write('budgets', { name: 'Mes', start: '2026-10-01', end: '2026-10-31', limitCop: '500', idempotencyKey: 'b' });
    const a = f.write('accounts', { name: 'Efectivo', initialCop: '100', type: 'cash', idempotencyKey: 'a' });
    const c = f.write('categories', { budgetId: b.id, name: 'Comida', allocatedCop: '200', idempotencyKey: 'c' });
    const m = f.write('movements', { budgetId: b.id, category: c.name, accountId: a.id, concept: 'Pan', kind: 'expense', amountCop: '20', date: '2026-10-02', idempotencyKey: 'm' });
    f.write('categories', { id: c.id, version: 1, budgetId: b.id, name: 'Alimentos', allocatedCop: '200', idempotencyKey: 'rename' });
    assert.equal(f.state().movements[0].category, 'Alimentos');
    assert.equal(f.state().categories[0].spentCop, '20');
    const input = { id: m.id, version: 2, concept: 'Pan integral', amountCop: '30', accountId: a.id, idempotencyKey: 'edit' };
    f.write('edit-movement', input);
    f.write('edit-movement', input);
    assert.equal(f.state().accounts[0].balanceCop, '70');
    assert.equal(f.state().budgets[0].spentCop, '30');
    assert.throws(() => f.write('edit-movement', { ...input, amountCop: '40', idempotencyKey: 'stale' }), /cambió/);
    assert.equal(f.state().movements.length, 1);
  } finally { store.close(); }
});

test('orden de categorías se persiste, rechaza IDs ajenos y no pierde categorías', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const b = f.write('budgets', { name: 'Mes', start: '2026-10-01', end: '2026-10-31', limitCop: '500', idempotencyKey: 'b' });
    const c1 = f.write('categories', { budgetId: b.id, name: 'Uno', allocatedCop: '100', idempotencyKey: '1' });
    const c2 = f.write('categories', { budgetId: b.id, name: 'Dos', allocatedCop: '100', idempotencyKey: '2' });
    f.write('category-order', { budgetId: b.id, ids: [c2.id, c1.id], idempotencyKey: 'order' });
    assert.deepEqual(f.state().categories.map(c => c.id), [c2.id, c1.id]);
    assert.throws(() => f.write('category-order', { budgetId: b.id, ids: [c1.id, 'foreign'], idempotencyKey: 'bad' }), /Orden/);
    assert.equal(f.state().categories.length, 2);
  } finally { store.close(); }
});

test('grupos importados se renombran y ordenan sin separar las categorías de su grupo', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const b = f.write('budgets', { name: 'Mes', start: '2026-10-01', end: '2026-10-31', limitCop: '500', idempotencyKey: 'b' });
    f.write('categories', { budgetId: b.id, name: 'Uno', group: 'Casa', allocatedCop: '100', idempotencyKey: '1' });
    f.write('edit-group', { budgetId: b.id, originalName: 'Casa', name: 'Hogar', color: '#898be6', icon: 'Home', idempotencyKey: 'rename' });
    assert.equal(f.state().categories[0].group, 'Hogar');
    assert.equal(f.state().groups[0].name, 'Hogar');
    f.write('group-layout', { budgetId: b.id, names: ['Hogar'], idempotencyKey: 'order' });
    assert.deepEqual(f.state().budgets[0].groupOrder, ['Hogar']);
    assert.throws(() => f.write('group-layout', { budgetId: b.id, names: ['Ajeno'], idempotencyKey: 'bad' }), /Orden/);
  } finally { store.close(); }
});

test('cuentas Monymi permiten editar su saldo actual sin duplicar movimientos', () => {
  const store = openStore(':memory:');
  try {
    const f = store.finance;
    const a = f.write('accounts', { name: 'Tarjeta', type: 'credit', initialCop: '100', budgetCop: '500', interestRate: '12.5', idempotencyKey: 'a' });
    f.write('movements', { accountId: a.id, concept: 'Compra', category: 'Varios', amountCop: '20', date: '2026-10-02', kind: 'expense', idempotencyKey: 'm' });
    f.write('edit-account', { id: a.id, version: 1, name: 'Tarjeta dos', type: 'credit', balanceCop: '90', budgetCop: '600', interestRate: '10', idempotencyKey: 'edit' });
    assert.equal(f.state().accounts[0].balanceCop, '90');
    assert.equal(f.state().movements.length, 1);
    assert.throws(() => f.write('edit-account', { id: a.id, version: 1, idempotencyKey: 'stale' }), /cambió/);
  } finally { store.close(); }
});
