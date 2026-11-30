import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { openStore } from '../server/store.ts';
import { createApp } from '../server/app.ts';

test('bot HTTP: guarda cifrado, persiste y exige origen/token local; GET no expone secretos', async () => {
  mkdirSync('.test-data',{recursive:true});
  const filename=join(mkdtempSync(resolve('.test-data/bot-')),'test.sqlite');
  let store=openStore(filename);
  const server=createServer();
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${(server.address() as any).port}`;
  server.on('request',createApp(store,{origin}));
  const secret='123456789:'+'Z'.repeat(35);
  try {
    const status=await fetch(origin+'/api/bot');
    assert.equal(status.status,200);
    const {token}=await (await fetch(origin+'/api/session')).json() as any;
    const headers={'Content-Type':'application/json',Origin:origin,'X-CodosBrain-Token':token};
    const body=JSON.stringify({name:'Mi bot',token:secret,chatId:'1234',userId:'1234',timeZone:'America/Bogota',version:0});
    assert.equal((await fetch(origin+'/api/bot',{method:'POST',headers:{...headers,Origin:'https://other.test'},body})).status,403);
    assert.equal((await fetch(origin+'/api/bot/verify',{method:'POST',headers:{Origin:origin},body:'{}'})).status,403);
    const saved=await fetch(origin+'/api/bot',{method:'POST',headers,body});
    assert.equal(saved.status,200);
    assert.equal((await saved.json() as any).hasToken,true);
    assert.equal((await (await fetch(origin+'/api/bot')).text()).includes(secret),false);
    assert.equal((await fetch(origin+'/api/bot',{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
  } finally {await new Promise<void>(resolve=>server.close(()=>resolve()));store.close();}
  assert.equal(readFileSync(filename).includes(Buffer.from(secret)),false);
  store=openStore(filename);
  try {assert.equal(store.connectors.telegram.load()?.name,'Mi bot');assert.equal(store.connectors.telegram.load()?.token,secret);} finally {store.close();}
});
