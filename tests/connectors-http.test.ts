import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { openStore } from '../server/store.ts';
import { createApp } from '../server/app.ts';

test('conexiones HTTP: secretos privados, escritura protegida y OAuth sin acceso cross-site a los datos', async () => {
  const store = openStore(':memory:'), server = createServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(server.address() as any).port}`;
  server.on('request', createApp(store, { origin }));
  try {
    const { token } = await (await fetch(origin + '/api/session')).json() as any;
    const headers = { Origin: origin, 'Content-Type': 'application/json', 'X-CodosBrain-Token': token };
    const post = (path: string, body: unknown) => fetch(origin + path, { method: 'POST', headers, body: JSON.stringify(body) });
    assert.equal((await fetch(origin + '/api/connections')).status, 200);
    assert.equal((await post('/api/connections/processor', { apiKey: 'synthetic-private', dailyLimit: 10, paidProject: true })).status, 200);
    const status = await (await fetch(origin + '/api/connections')).json() as any;
    assert.equal(status.configured, true); assert.equal(status.enabled, false);
    assert.ok(!JSON.stringify(status).includes('synthetic-private'));
    const usage = await fetch(origin + '/api/usage');
    assert.equal(usage.status, 200);
    assert.equal(usage.headers.get('cache-control'), 'no-store');
    const usageData = await usage.json() as any;
    assert.equal(usageData.dailyLimit, 10);
    assert.equal(usageData.monthToDate.estimatedUsd, '0.000000000');
    assert.ok(!JSON.stringify(usageData).includes('synthetic-private'));
    assert.equal((await post('/api/connections/enable', { enabled: true })).status, 400);
    assert.equal((await fetch(origin + '/api/connections/processor', { method: 'POST', headers: { ...headers, Origin: 'https://external.test' }, body: '{}' })).status, 403);
    await post('/api/gmail/configure', { clientId: 'test.apps.googleusercontent.com', clientSecret: 'secret' });
    const flow = await post('/api/gmail/connect', {});
    assert.match(flow.headers.get('set-cookie')!, /HttpOnly/);
    const callback = await fetch(origin + '/api/gmail/callback?state=bad&code=fake', { headers: { 'Sec-Fetch-Site': 'cross-site' }, redirect: 'manual' });
    assert.equal(callback.headers.get('location'), '/?connections=error');
    assert.equal((await fetch(origin + '/api/information', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
    assert.deepEqual(await (await fetch(origin + '/api/information')).json(), { rows: [] });
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); store.close(); }
});
