import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createApp} from '../server/app.ts';
import {openStore} from '../server/store.ts';

test('private workspace paths never reach a downstream static or development server', async () => {
  const store = openStore(':memory:');
  const server = createServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(server.address() as {port:number}).port}`;
  const app = createApp(store, {origin});
  // Synthetic fallback stands for the static/dev middleware; no private file is read.
  app.use((_req,res) => res.send('public asset fallback'));
  server.on('request', app);
  try {
    for (const path of ['/data/private.sqlite','/DATA/private.sqlite','/.git/config','/.env.production','/server/access.ts','/docs/private.md','/.test-data/private.txt','/@fs/C:/workspace/data/private.sqlite','/%64ata/private.txt','/private.connectors-key']) {
      const response = await fetch(origin + path);
      assert.equal(response.status,404,path);
      assert.doesNotMatch(await response.text(), /public asset fallback/);
    }
    const response = await fetch(origin + '/src/main.tsx');
    assert.equal(response.status,200);
    assert.match(response.headers.get('permissions-policy') ?? '', /camera=\(\)/);
    assert.equal(response.headers.get('cross-origin-resource-policy'),'same-origin');
  } finally { await new Promise<void>(resolve => server.close(()=>resolve())); store.close(); }
});
