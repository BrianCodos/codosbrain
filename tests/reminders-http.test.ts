import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { openStore } from '../server/store.ts';
import { createApp } from '../server/app.ts';

test('HTTP de recordatorios: guardado local, conexión explícita y callback aislado de CSRF', async () => {
  const store = openStore(':memory:'), server = createServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  server.on('request', createApp(store, { origin }));
  try {
    const { token } = await (await fetch(origin + '/api/session')).json() as { token: string };
    const headers = { Origin: origin, 'Content-Type': 'application/json', 'X-CodosBrain-Token': token };
    // Public HTML navigation must work after Google's cross-site redirect;
    // API reads and mutations remain blocked to external origins.
    const navigation = { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document', Accept: 'text/html' };
    const navigationStatus = await new Promise<number | undefined>((resolve, reject) => { const req = request(origin + '/', { headers: navigation }, res => { res.resume(); resolve(res.statusCode); }); req.on('error', reject); req.end(); });
    assert.equal(navigationStatus, 404);
    assert.equal((await fetch(origin + '/api/session', { headers: navigation })).status, 403);
    const input = { title: 'Prueba HTTP', start: '2026-11-26', end: '2026-11-27', allDay: true, notes: '', location: '', idempotencyKey: 'http-event' };
    assert.equal((await fetch(origin + '/api/reminders', { method: 'POST', headers, body: JSON.stringify(input) })).status, 201);
    assert.equal((await fetch(origin + '/api/reminders', { method: 'POST', headers, body: JSON.stringify(input) })).status, 201);
    const read = await (await fetch(origin + '/api/reminders')).json() as any;
    assert.equal(read.events.length, 1); assert.equal(read.google.connected, false);
    assert.equal((await fetch(origin + '/api/google/configure', { method: 'POST', headers: { ...headers, Origin: 'https://evil.example' }, body: '{}' })).status, 403);
    const config = { clientId: 'test.apps.googleusercontent.com', clientSecret: 'synthetic-private-secret' };
    assert.equal((await fetch(origin + '/api/google/configure', { method: 'POST', headers, body: JSON.stringify(config) })).status, 200);
    const start = await fetch(origin + '/api/google/connect', { method: 'POST', headers, body: '{}' });
    const flow = await start.json() as any;
    assert.match(start.headers.get('set-cookie')!, /HttpOnly/);
    assert.match(start.headers.get('set-cookie')!, /SameSite=Lax/);
    assert.ok(!JSON.stringify(flow).includes('browserKey'));
    const state = new URL(flow.url).searchParams.get('state');
    const callback = await fetch(origin + '/api/google/callback?state=' + state + '&code=fake', { headers: { 'Sec-Fetch-Site': 'cross-site' }, redirect: 'manual' });
    assert.equal(callback.status, 303); assert.equal(callback.headers.get('location'), '/?calendar=error');
    assert.equal((await fetch(origin + '/api/google/connect', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
    assert.equal((await fetch(origin + '/api/google/events?month=invalid')).status, 400);
    assert.deepEqual(await (await fetch(origin + '/api/google/events?month=2026-11')).json(), { events: [] });
    const status = JSON.stringify(await (await fetch(origin + '/api/reminders')).json());
    assert.ok(!status.includes(config.clientSecret)); assert.ok(!status.includes(config.clientId));
    assert.equal((await fetch(origin + '/api/reminders/' + read.events[0].id, { method: 'PATCH', headers, body: JSON.stringify({ ...input, title: 'Editado', version: 1, archived: false }) })).status, 200);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); store.close(); }
});
