import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { connectorsStore } from '../server/connectors-store.ts';

test('usage summary isolates owner, sums the current Bogota month and prices recorded tokens', () => {
  const db = new DatabaseSync(':memory:');
  const secrets = {encryptionKey: Buffer.alloc(32, 1)};
  const store = connectorsStore(db, 'one', ':memory:', secrets);
  const other = connectorsStore(db, 'two', ':memory:', secrets);
  try {
    store.reserve('2026-11-30'); store.recordTokens('2026-11-30', 1000000, 1000000);
    store.reserve('2026-12-01'); store.recordTokens('2026-12-01', 1000, 100);
    store.reserve('2026-12-01'); // Failed request: counts against quota, no invented tokens.
    store.reserve('2026-12-02'); store.recordTokens('2026-12-02', 2000, 200);
    other.reserve('2026-12-01'); other.recordTokens('2026-12-01', 999999, 999999);
    const summary = store.usageSummary(new Date('2026-12-02T04:30:00Z'));
    assert.equal(summary.day, '2026-12-01');
    assert.equal(summary.month, '2026-12');
    assert.equal(summary.today.attempts, 2);
    assert.equal(summary.monthToDate.attempts, 2);
    assert.equal(summary.monthToDate.inputTokens, 1000);
    assert.equal(summary.monthToDate.outputTokens, 100);
    assert.equal(summary.monthToDate.estimatedUsd, '0.000400000');
    assert.equal(summary.dailyLimit, 100);
    assert.equal(summary.pricing.model, summary.model);
    const next = store.usageSummary(new Date('2026-12-02T05:30:00Z'));
    assert.equal(next.monthToDate.attempts, 3);
    assert.equal(next.monthToDate.estimatedUsd, '0.001200000');
    assert.equal(store.usageSummary(new Date('2027-01-01T05:00:00Z')).monthToDate.estimatedUsd, '0.000000000');
    assert.ok(!JSON.stringify(summary).includes('encryptionKey'));
  } finally { db.close(); }
});
