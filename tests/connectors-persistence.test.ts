import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { openStore } from '../server/store.ts';

test('conexiones: credenciales cifradas, presupuesto persistente y rollback del registro completo', () => {
  mkdirSync(resolve('.test-data'), { recursive: true });
  const file = join(mkdtempSync(resolve('.test-data/connectors-')), 'test.sqlite');
  let store = openStore(file); const db = new DatabaseSync(file);
  try {
    store.connectors.configure({ apiKey: 'synthetic-private-key', dailyLimit: 1, paidProject: true });
    assert.equal(store.connectors.reserve('2026-11-30'), true);
    assert.ok(!JSON.stringify(db.prepare('SELECT payload FROM connectors').all()).includes('synthetic-private-key'));
    store.close(); store = openStore(file);
    assert.equal(store.connectors.config().apiKey, 'synthetic-private-key');
    assert.equal(store.connectors.reserve('2026-11-30'), false);
    const mail = { account: 'test@example.test', id: 'abc', threadId: 'def', subject: 'Prueba', from: 'test@example.test', receivedAt: '2026-11-30T10:00:00Z', text: 'Tu pedido está listo.', attachments: false, truncated: false };
    const analysis = { disposition: 'save', reason: 'Pedido', items: [{ kind: 'order', title: 'Pedido', summary: 'Pedido listo.', evidence: 'Tu pedido está listo.', date: '', amount: '', currency: '', reference: '' }] };
    store.information.enqueue([mail]);
    db.exec("CREATE TRIGGER fail_information BEFORE UPDATE ON information BEGIN SELECT RAISE(ABORT, 'synthetic failure'); END;");
    assert.throws(() => store.information.complete(mail.account, mail.id, analysis), /synthetic/);
    assert.equal(store.listMemories().length, 0); assert.equal(store.information.pending().length, 1);
    db.exec('DROP TRIGGER fail_information');
    store.information.complete(mail.account, mail.id, analysis);
    assert.equal(store.listMemories().length, 1);
  } finally { db.close(); store.close(); }
});
