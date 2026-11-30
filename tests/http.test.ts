import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { openStore } from '../server/store.ts';
import { createApp, validateBinding } from '../server/app.ts';

test('HTTP rechaza Host/Origin falsos y mutaciones sin token; guarda y lee datos sin CORS', async () => {
  assert.throws(() => validateBinding('0.0.0.0'), /127.0.0.1/);
  assert.throws(() => validateBinding('::'), /127.0.0.1/);
  assert.equal(validateBinding(undefined), '127.0.0.1');
  const store = openStore(':memory:');
  const server = createServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const origin = `http://127.0.0.1:${port}`;
  server.on('request', createApp(store, { origin }));
  const input = { concept: 'HTTP sintético', amountCop: '2500', category: 'Prueba', date: '2026-10-20', idempotencyKey: 'http1' };
  try {
    const hostileHostStatus = await new Promise<number | undefined>((resolve, reject) => {
      const req = request(origin + '/api/state', { headers: { Host: 'evil.example' } }, res => { res.resume(); resolve(res.statusCode); });
      req.on('error', reject); req.end();
    });
    assert.equal(hostileHostStatus, 403);
    assert.equal((await fetch(origin + '/api/state', { headers: { Origin: 'https://evil.example' } })).status, 403);
    const session = await fetch(origin + '/api/session');
    assert.equal(session.headers.get('access-control-allow-origin'), null);
    const { token } = await session.json() as { token: string };
    const headers = { Origin: origin, 'Content-Type': 'application/json', 'X-CodosBrain-Token': token };
    for (const altered of [{ ...headers, Origin: 'https://evil.example' }, { ...headers, Origin: 'null' }, { ...headers, 'X-CodosBrain-Token': '' }, { 'Content-Type': 'application/json' }]) {
      assert.equal((await fetch(origin + '/api/expenses', { method: 'POST', headers: altered, body: JSON.stringify(input) })).status, 403);
    }
    assert.equal(store.listExpenses().length, 0);
    assert.equal((await fetch(origin + '/api/expenses', { method: 'POST', headers, body: JSON.stringify(input) })).status, 201);
    assert.equal((await fetch(origin + '/api/expenses', { method: 'POST', headers, body: JSON.stringify(input) })).status, 201);
    assert.equal((await fetch(origin + '/api/expenses', { method: 'POST', headers, body: JSON.stringify({ ...input, amountCop: '0' }) })).status, 400);
    assert.equal((await fetch(origin + '/api/expenses', { method: 'POST', headers, body: '{' })).status, 400);
    const memory = await (await fetch(origin + '/api/memories', { method: 'POST', headers, body: JSON.stringify({ text: 'Prueba', source: 'HTTP', idempotencyKey: 'm1' }) })).json() as { id: string; version: number };
    assert.equal((await fetch(origin + '/api/memories/' + memory.id, { method: 'PATCH', headers, body: JSON.stringify({ text: 'Corregida', source: 'HTTP', version: memory.version }) })).status, 200);
    assert.equal((await fetch(origin + '/api/chat', { method: 'POST', headers, body: JSON.stringify({ text: '/gastos', idempotencyKey: 'c1' }) })).status, 201);
    const state = await (await fetch(origin + '/api/state')).json() as any;
    assert.equal(state.expenses.length, 1);
    assert.equal(state.totalCop, '2500');
    assert.equal(state.memories[0].text, 'Corregida');
    assert.equal(state.chat.length, 1);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); store.close(); }
});
