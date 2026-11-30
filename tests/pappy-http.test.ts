import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { openStore } from '../server/store.ts';
import { createApp } from '../server/app.ts';

test('Pappy HTTP persiste lotes y rechaza escrituras y lecturas externas', async () => {
  const store = openStore(':memory:'), server = createServer();
  await new Promise<void>(resolve => server.listen(0,'127.0.0.1',resolve));
  const origin = `http://127.0.0.1:${(server.address() as any).port}`;
  server.on('request',createApp(store,{origin}));
  try {
    const {token} = await (await fetch(origin+'/api/session')).json() as any;
    const body = JSON.stringify({ idempotencyKey:'parents',operations:[{path:'users/papa',action:'set',version:0,data:{uid:'papa',displayName:'Papá'}}] });
    const headers = {Origin:origin,'Content-Type':'application/json','X-CodosBrain-Token':token};
    assert.equal((await fetch(origin+'/api/pappy/write',{method:'POST',headers,body})).status,200);
    assert.equal((await fetch(origin+'/api/pappy/write',{method:'POST',headers,body})).status,200);
    const rows = await (await fetch(origin+'/api/pappy/records?path=users')).json() as any[];
    assert.equal(rows.length,1);
    const policy=(await fetch(origin+'/api/session')).headers.get('content-security-policy')??'';
    assert.ok(!policy.includes('frame-src data:'));
    assert.equal((await fetch(origin+'/api/pappy/write',{method:'POST',headers:{...headers,Origin:'https://evil.example'},body})).status,403);
    assert.equal((await fetch(origin+'/api/pappy/records?path=users',{headers:{Origin:'https://evil.example'}})).status,403);
    assert.equal((await fetch(origin+'/api/pappy/records?path=../../data')).status,400);
  } finally { await new Promise<void>(resolve => server.close(()=>resolve())); store.close(); }
});
