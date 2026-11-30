import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { openStore } from '../server/store.ts';

test('rechaza importes ambiguos, fechas inválidas y claves reutilizadas con otro contenido sin alterar datos', () => {
  const store = openStore(':memory:');
  const input = { concept: 'Sintético', amountCop: '9007199254740993', category: 'Pruebas', date: '2026-10-20', idempotencyKey: 'test-key-001' };
  try {
    for (const amountCop of ['0', '-1', '1.5', 'NaN', 'Infinity', '1e3', '01', ' 1', '', '9223372036854775808', 123, null]) {
      assert.throws(() => store.addExpense({ ...input, amountCop } as any), /importe/i);
    }
    for (const date of ['2026-02-30', '2026-13-01', 'ayer', '0000-01-01']) assert.throws(() => store.addExpense({ ...input, date }), /fecha/i);
    assert.throws(() => store.addExpense({ ...input, concept: ' ' }), /concepto/i);
    assert.throws(() => store.addExpense({ ...input, category: '' }), /categoría/i);
    assert.throws(() => store.addExpense({ ...input, idempotencyKey: '' }), /clave/i);
    assert.equal(store.listExpenses().length, 0);
    const saved = store.addExpense(input);
    assert.equal(saved.amountCop, '9007199254740993');
    assert.throws(() => store.addExpense({ ...input, amountCop: '2' }), /clave/i);
    assert.deepEqual(store.listExpenses(), [saved]);
  } finally { store.close(); }
});

test('un gasto explícito persiste exactamente una vez al reintentar y reabrir SQLite', () => {
  // Fixtures sintéticos aislados de la futura base de la aplicación.
  // Se conservan: esta prueba no realiza borrados automáticos.
  mkdirSync(resolve('.test-data'), { recursive: true });
  const directory = mkdtempSync(resolve('.test-data/expenses-'));
  const filename = join(directory, 'test.sqlite');
  const expense = {
    concept: 'Prueba sintética', amountCop: '12345',
    category: 'Pruebas', date: '2026-10-20',
    idempotencyKey: 'synthetic-expense-001',
  };
  const store = openStore(filename);
  try {
    assert.deepEqual(store.listExpenses(), []);
    const saved = store.addExpense(expense);
    assert.equal(saved.amountCop, '12345');
    assert.deepEqual(store.addExpense(expense), saved);
    assert.equal(store.listExpenses().length, 1);
  } finally {
    store.close();
  }
  const reopened = openStore(filename);
  try {
    assert.equal(reopened.listExpenses().length, 1);
    assert.equal(reopened.listExpenses()[0].concept, expense.concept);
    assert.equal(reopened.listExpenses()[0].amountCop, '12345');
  } finally {
    reopened.close();
  }
});
