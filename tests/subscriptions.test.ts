import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../server/store.ts';

test('suscripciones: persistencia, reintento, edición y archivo sin cargos', () => {
  const dir = mkdtempSync(join(tmpdir(), 'subscriptions-'));
  const filename = join(dir, 'test.db');
  let store = openStore(filename);
  const input = { name: 'Servicio de prueba', amount: '12.99', currency: 'USD', cycle: 'monthly', renewal: '2026-12-15', notes: '', idempotencyKey: 'create' };
  try {
    const row = store.finance.write('subscriptions', input);
    assert.equal(row.amountMinor, '1299');
    assert.equal(store.finance.write('subscriptions', input).id, row.id);
    store.close(); store = openStore(filename);
    assert.equal((store.finance.state() as any).subscriptions.length, 1);
    const edited = store.finance.write('subscriptions', { ...input, id: row.id, version: 1, amount: '0', idempotencyKey: 'edit' });
    assert.equal(edited.amountMinor, '0');
    assert.throws(() => store.finance.write('subscriptions', { ...input, id: row.id, version: 1, idempotencyKey: 'stale' }), /cambió/);
    const archive = store.finance.write('subscription-archive', { id: row.id, version: 2, archived: true, idempotencyKey: 'archive' });
    assert.equal(archive.archived, true);
    assert.equal(store.finance.write('subscription-archive', { id: row.id, version: 3, archived: false, idempotencyKey: 'restore' }).archived, false);
    assert.equal(store.finance.state().movements.length, 0);
    assert.equal(store.finance.state().calendar.length, 0);
  } finally { store.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('suscripciones: valida importes exactos, fechas, opciones y referencias', () => {
  const store = openStore(':memory:');
  const input = { name: 'Prueba', amount: '10', currency: 'COP', cycle: 'yearly', renewal: '2026-12-01', notes: '', idempotencyKey: 'valid' };
  try {
    for (const bad of [{ amount: '-1' }, { amount: 'NaN' }, { amount: '1.001' }, { amount: '92233720368547759' }, { renewal: '2026-02-30' }, { currency: 'XYZ' }, { cycle: 'daily' }, { name: '' }, { id: 'missing', version: 1 }]) {
      assert.throws(() => store.finance.write('subscriptions', { ...input, ...bad }));
    }
    assert.equal(store.finance.write('subscriptions', input).amountMinor, '1000');
    assert.equal((store.finance.state() as any).subscriptions.length, 1);
  } finally { store.close(); }
});
