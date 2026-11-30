import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { openStore } from '../server/store.ts';

test('un fallo SQLite no anuncia éxito ni consume la clave; el reintento puede persistir', () => {
  mkdirSync(resolve('.test-data'), { recursive: true });
  const file = join(mkdtempSync(resolve('.test-data/atomic-')), 'test.sqlite');
  const store = openStore(file);
  const control = new DatabaseSync(file);
  try {
    control.exec("CREATE TRIGGER fail_expense BEFORE INSERT ON expenses BEGIN SELECT RAISE(ABORT, 'fallo sintético'); END;");
    const expense = { concept: 'Sintético', amountCop: '10', category: 'Prueba', date: '2026-10-20', idempotencyKey: 'retry' };
    assert.throws(() => store.addExpense(expense), /fallo sintético/);
    assert.deepEqual(store.listExpenses(), []);
    // Solo se retira el disparador de fallo de esta base de test; no se borra ningún registro.
    control.exec('DROP TRIGGER fail_expense');
    store.addExpense(expense);
    assert.equal(store.listExpenses().length, 1);
    control.exec("CREATE TRIGGER fail_chat BEFORE INSERT ON chat BEGIN SELECT RAISE(ABORT, 'fallo sintético'); END;");
    assert.throws(() => store.sendCommand({ text: '/ayuda', idempotencyKey: 'retry' }), /fallo sintético/);
    assert.deepEqual(store.listChat(), []);
    control.exec('DROP TRIGGER fail_chat');
    store.sendCommand({ text: '/ayuda', idempotencyKey: 'retry' });
    assert.equal(store.listChat().length, 1);
  } finally { control.close(); store.close(); }
});
