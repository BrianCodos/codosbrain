import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { openStore } from '../server/store.ts';
import { createApp } from '../server/app.ts';
test('memoria y personalidad: HTTP protegido, Markdown y persistencia al reiniciar; importación sin clave no consume',async()=>{
 mkdirSync('.test-data',{recursive:true});const filename=join(mkdtempSync(resolve('.test-data/memory-')),'test.sqlite');let store=openStore(filename);
 const server=createServer();await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${(server.address() as any).port}`;server.on('request',createApp(store,{origin}));
 try{
  const {token}=await(await fetch(origin+'/api/session')).json() as any;const headers={'Content-Type':'application/json',Origin:origin,'X-CodosBrain-Token':token};
  assert.equal((await fetch(origin+'/api/bot/personality',{method:'POST',headers:{...headers,Origin:'https://external.test'},body:JSON.stringify({instructions:'x'})})).status,403);
  const sent=await fetch(origin+'/api/chat',{method:'POST',headers,body:JSON.stringify({text:'Organizo el proyecto Huerta.',idempotencyKey:'chat'})});assert.equal(sent.status,400);
  // Existing pre-agent conversations remain readable and compacted without a provider.
  store.sendCommand({text:'Organizo el proyecto Huerta.',idempotencyKey:'legacy-chat'});
  const docs=await(await fetch(origin+'/api/chat-memory')).json() as any[];assert.equal(docs.length,1);
  const file=await fetch(origin+'/api/chat-memory/'+docs[0].id+'/file');assert.match(file.headers.get('content-disposition')??'',/attachment/);assert.match(await file.text(),/Huerta/);
  assert.equal((await fetch(origin+'/api/bot/personality',{method:'POST',headers,body:JSON.stringify({instructions:'Habla con claridad.'})})).status,200);
  assert.equal((await fetch(origin+'/api/subscriptions/analyze',{method:'POST',headers,body:JSON.stringify({text:'Servicio mensual'})})).status,400);
  assert.equal(store.connectors.usage(new Date().toLocaleDateString('en-CA',{timeZone:'America/Bogota'})).attempts,0);
 }finally{await new Promise<void>(r=>server.close(()=>r()));store.close();}
 store=openStore(filename);try{assert.equal(store.chatMemory.list().length,1);assert.equal(store.chatMemory.personality().instructions,'Habla con claridad.');assert.match(store.chatMemory.list()[0].summary,/Huerta/);}finally{store.close();}
});
