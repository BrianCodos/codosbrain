import test from 'node:test';
import assert from 'node:assert/strict';
import { pendingKey } from '../src/api.ts';
import { openStore } from '../server/store.ts';

test('A persisted without response, rejected B, reload, retry A creates only one A', async () => {
  const entries = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  } });
  const store = openStore(':memory:');
  const a = { concept: 'Synthetic A', amountCop: '10', category: 'Test', date: '2026-10-20' };
  const b = { ...a, amountCop: '0' };
  try {
    const first = pendingKey('/expenses', a);
    store.addExpense({ ...a, idempotencyKey: first.key }); // response lost
    const second = pendingKey('/expenses', b);
    assert.throws(() => store.addExpense({ ...b, idempotencyKey: second.key }));
    // Fresh module with only persisted session storage, as after a reload.
    const modulePath = '../src/api.js?reload=1';
    const reloaded = await import(modulePath) as typeof import('../src/api.ts');
    const retry = reloaded.pendingKey('/expenses', a);
    store.addExpense({ ...a, idempotencyKey: retry.key });
    assert.equal(store.listExpenses().length, 1);
    assert.equal(retry.key, first.key);
    retry.complete();
    assert.equal(reloaded.pendingKey('/expenses', b).key, second.key);
    const next = reloaded.pendingKey('/expenses', a);
    assert.notEqual(next.key, first.key);
    first.complete(); // late completion must not discard a newer operation
    assert.equal(reloaded.pendingKey('/expenses', a).key, next.key);
  } finally { store.close(); Reflect.deleteProperty(globalThis, 'sessionStorage'); }
});
