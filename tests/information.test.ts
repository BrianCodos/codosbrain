import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

const mail = { account: 'synthetic@example.test', id: 'abc123', threadId: 'abc', subject: 'Factura Internet', from: 'billing@example.test', receivedAt: '2026-11-30T10:00:00Z', text: 'Internet vence el 2026-12-05. Total COP 100000.', attachments: false, truncated: false };
const analysis = { disposition: 'save', reason: 'Vencimiento explícito', items: [{ kind: 'bill', title: 'Factura Internet', summary: 'Internet pendiente de pago.', evidence: 'Internet vence el 2026-12-05. Total COP 100000.', date: '2026-12-05', amount: '100000.00', currency: 'COP', reference: 'invoice-123' }] };

test('correo: persiste información y vencimiento atómicos, con procedencia y sin gasto ni duplicado', () => {
  const store = openStore(':memory:');
  try {
    store.information.enqueue([mail]);
    assert.equal(store.information.pending().length, 1);
    store.information.complete(mail.account, mail.id, analysis);
    store.information.enqueue([mail]);
    store.information.complete(mail.account, mail.id, analysis);
    assert.equal(store.information.pending().length, 0);
    const rows = store.information.list();
    assert.equal(rows.length, 1); assert.equal(rows[0].status, 'saved');
    assert.equal(rows[0].items[0].amount, '100000.00');
    const events = store.reminders.list();
    assert.equal(events.length, 1); assert.equal(events[0].kind, 'bill');
    assert.match(events[0].notes, /Gmail.*abc123/s);
    assert.equal(store.listExpenses().length, 0);
    assert.equal(store.finance.state().movements.length, 0);
  } finally { store.close(); }
});

test('correo: evidencia inventada, fechas inválidas, adjuntos y cambios de un hilo pasan a revisión', () => {
  const store = openStore(':memory:');
  try {
    store.information.enqueue([mail]); store.information.complete(mail.account, mail.id, analysis);
    for (const [id, result] of [
      ['abc124', analysis],
      ['abc125', { ...analysis, items: [{ ...analysis.items[0], evidence: 'texto que no existe' }] }],
      ['abc126', { ...analysis, items: [{ ...analysis.items[0], date: '2026-02-30' }] }],
    ] as const) {
      store.information.enqueue([{ ...mail, id }]); store.information.complete(mail.account, id, result);
    }
    store.information.enqueue([{ ...mail, id: 'abc127', threadId: 'another', attachments: true }]);
    store.information.complete(mail.account, 'abc127', analysis);
    assert.equal(store.information.list().filter(row => row.status === 'review').length, 4);
    assert.equal(store.reminders.list().length, 1);
  } finally { store.close(); }
});

test('correo: valores extraídos que no aparecen en la evidencia nunca se incorporan automáticamente', () => {
  const store = openStore(':memory:');
  try {
    store.information.enqueue([mail]);
    store.information.complete(mail.account, mail.id, { ...analysis, items: [{ ...analysis.items[0], date: '2027-02-15', amount: '990000.00' }] });
    assert.equal(store.information.list()[0].status, 'review');
    assert.equal(store.reminders.list().length, 0);
    assert.equal(store.listMemories().length, 0);
  } finally { store.close(); }
});

test('correo: un caso ambiguo se resuelve como nota revisada sin nueva llamada a IA', () => {
  const store = openStore(':memory:');
  try {
    store.information.enqueue([mail]);
    store.information.complete(mail.account, mail.id, { disposition: 'review', reason: 'Revisar contexto', items: [] });
    const row = store.information.list()[0];
    const input = { text: 'Internet pendiente. Confirmar fecha con el proveedor.', version: row.updatedAt };
    store.information.remember(row.key, input);
    store.information.remember(row.key, input);
    assert.equal(store.listMemories().length, 1); assert.match(store.listMemories()[0].text, /Confirmar fecha/);
    assert.match(store.listMemories()[0].source, /Gmail/); assert.equal(store.information.list()[0].status, 'saved');
  } finally { store.close(); }
});
