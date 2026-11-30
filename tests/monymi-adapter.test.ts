import test from 'node:test';
import assert from 'node:assert/strict';
import { toMonymiBudgets, exactDisplayNumber } from '../src/monymi-adapter.ts';

test('Monymi recibe categorías, grupos y gastos reales sin inventar datos ni perder precisión', () => {
  const base = { createdAt: '', version: 1 };
  const rows = toMonymiBudgets({
    budgets: [{ ...base, id: 'b', name: 'Mes', limitCop: '500', archived: false }],
    categories: [{ ...base, id: 'c', budgetId: 'b', name: 'Comida', group: 'Casa', allocatedCop: '100', completed: true }],
    movements: [{ ...base, id: 'm', budgetId: 'b', category: 'Comida', kind: 'expense', amountCop: '20', concept: 'Pan', date: '2026-10-02' }],
    groups: [],
  });
  assert.equal(rows[0].categories[0].groupId, rows[0].categoryGroups![0].id);
  assert.equal(rows[0].categories[0].isCompleted, true);
  assert.equal(rows[0].expenses[0].amount, 20);
  assert.equal(rows[0].expenses[0].categoryId, 'c');
  assert.equal(rows[0].expenses[0].date, '2026-10-02');
  assert.ok(rows[0].expenses[0].date <= '2026-10-02', 'El filtro Hasta incluye el día completo.');
  assert.throws(() => exactDisplayNumber('9007199254740993'), /precisión/);
});
