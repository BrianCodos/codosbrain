import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openStore } from '../server/store.ts';

test('migración aditiva conserva registros previos y reabre cuentas y claves nuevas', () => {
  mkdirSync('.test-data', { recursive: true });
  const file = join(mkdtempSync(resolve('.test-data/migration-')), 'fixture.sqlite');
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE expenses(owner TEXT NOT NULL,key TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,key));
    CREATE TABLE memories(owner TEXT NOT NULL,id TEXT NOT NULL,key TEXT NOT NULL,original TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,key));
    CREATE TABLE chat(owner TEXT NOT NULL,key TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,key));`);
  const expense = { id: 'old', concept: 'Anterior sintético', category: 'General', amountCop: '9007199254740993', date: '2026-10-20', createdAt: '2026-10-20T00:00:00Z', idempotencyKey: 'old' };
  const memory = { id: 'm', text: 'Memoria sintética', source: 'Fixture', version: 1 };
  const chat = { id: 'c', text: '/ayuda', reply: 'Local', idempotencyKey: 'c' };
  old.prepare('INSERT INTO expenses VALUES(?,?,?)').run('local', 'old', JSON.stringify(expense));
  old.prepare('INSERT INTO memories VALUES(?,?,?,?,?)').run('local', 'm', 'm', '{}', JSON.stringify(memory));
  old.prepare('INSERT INTO chat VALUES(?,?,?)').run('local', 'c', JSON.stringify(chat));
  old.close();
  let store = openStore(file);
  const accountInput = { name: 'Nueva', type: 'cash', initialCop: '100', idempotencyKey: 'a' };
  try {
    assert.deepEqual(store.listExpenses(), [expense]);
    assert.deepEqual(store.listMemories(), [memory]);
    assert.deepEqual(store.listChat(), [chat]);
    assert.equal(store.finance.state().movements[0].budgetId, '');
    const account = store.finance.write('accounts', accountInput);
    store.close(); store = openStore(file);
    assert.equal(store.finance.write('accounts', accountInput).id, account.id);
    assert.equal(store.finance.state().accounts[0].balanceCop, '100');
    assert.equal(store.listExpenses()[0].amountCop, expense.amountCop);
  } finally { store.close(); }
});

test('fallo al guardar abono revierte gasto y clave; referencias ajenas no son válidas', () => {
  mkdirSync('.test-data', { recursive: true });
  const file = join(mkdtempSync(resolve('.test-data/atomic-finance-')), 'fixture.sqlite');
  const store = openStore(file);
  const control = new DatabaseSync(file);
  try {
    const f = store.finance;
    const account = f.write('accounts', { name: 'Caja', type: 'cash', initialCop: '500', idempotencyKey: 'a' });
    const debt = f.write('debts', { creditor: 'A', concept: 'B', principalCop: '300', date: '2026-10-01', idempotencyKey: 'd' });
    control.prepare('INSERT INTO finance_records VALUES(?,?,?,?)').run('other', 'accounts', 'foreign', JSON.stringify({ id: 'foreign', initialCop: '100' }));
    const body = { debtId: debt.id, accountId: account.id, amountCop: '100', date: '2026-10-20', idempotencyKey: 'p' };
    assert.throws(() => f.write('payments', { ...body, accountId: 'foreign' }), /Cuenta/);
    control.exec(`CREATE TRIGGER fail_payment BEFORE INSERT ON finance_records WHEN NEW.kind='payments'
      BEGIN SELECT RAISE(ABORT, 'injected payment failure'); END;`);
    assert.throws(() => f.write('payments', body), /injected payment failure/);
    assert.equal(store.listExpenses().length, 0);
    assert.equal(f.state().accounts[0].balanceCop, '500');
    assert.equal(f.state().debts[0].remainingCop, '300');
    control.exec('DROP TRIGGER fail_payment');
    f.write('payments', body);
    const otherConnection = openStore(file);
    try { otherConnection.finance.write('payments', body); } finally { otherConnection.close(); }
    assert.equal(f.state().payments.length, 1);
    assert.equal(f.state().accounts[0].balanceCop, '400');
  } finally { control.close(); store.close(); }
});
