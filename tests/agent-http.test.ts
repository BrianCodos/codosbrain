import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { openStore } from '../server/store.ts';
import { createApp } from '../server/app.ts';

test('web chat delegates to the central engine; only an explicit protected decision applies proposals',async()=>{
 const store=openStore(':memory:');store.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});
 const server=createServer();await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${(server.address() as {port:number}).port}`;let calls=0;
 const app=createApp(store,{origin,agentModel:{async generate(){calls++;return {content:{role:'model' as const,parts:calls===1?[{functionCall:{name:'remember',args:{text:'Prefiero las respuestas breves.'}}}]:[{text:'Revisa la propuesta.'}]},inputTokens:1,outputTokens:1};}}});server.on('request',app);
 try{
  const token=(await (await fetch(origin+'/api/session')).json() as any).token;
  const post=(path:string,body:any,withToken=true)=>fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(withToken?{'X-CodosBrain-Token':token}:{})},body:JSON.stringify(body)});
  assert.equal((await post('/api/agent/config',{enabled:true,version:0})).status,200);
  const response=await post('/api/chat',{text:'Recuerda mi preferencia',idempotencyKey:'one'});assert.equal(response.status,201);
  const chat=await response.json() as any;assert.equal(chat.agent.actions.length,1);assert.equal(store.listMemories().length,0);
  const path='/api/agent/actions/'+chat.agent.actions[0].id;
  assert.equal((await post(path,{confirm:true},false)).status,403);
  assert.equal((await post(path,{confirm:true,input:{text:'tampered'}})).status,400);
  assert.equal((await post(path,{confirm:true})).status,200);assert.equal(store.listMemories().length,1);
  const state=await (await fetch(origin+'/api/state')).json() as any;assert.equal(state.chat[0].agent.actions[0].status,'applied');
  await post('/api/chat',{text:'Recuerda mi preferencia',idempotencyKey:'one'});assert.equal(calls,2);
  const focus=await (await post('/api/chat',{text:'/finanzas',idempotencyKey:'focus'})).json() as any;
  assert.match(focus.reply,/Enfoque: finanzas/);assert.equal(focus.navigate,undefined);assert.equal(calls,2);
  await post('/api/chat',{text:'/finanzas analiza mis gastos',idempotencyKey:'query'});assert.equal(calls,3);
  assert.equal((await (await fetch(origin+'/api/agent')).json() as any).focus,'finanzas');
  assert.equal((await post('/api/agent/commands',{command:'familia',focus:'violeta'},false)).status,403);
  assert.equal((await post('/api/agent/commands',{command:'familia',focus:'violeta'})).status,200);
  const alias=await (await post('/api/chat',{text:'/familia',idempotencyKey:'alias'})).json();assert.match(alias.reply,/Enfoque: violeta/);assert.equal(calls,3);
  assert.equal((await post('/api/agent/focus',{focus:'todo'},false)).status,403);
  const cleared=await (await post('/api/agent/focus',{focus:'todo'})).json();assert.equal(cleared.focus,'todo');assert.equal(calls,3);
  assert.equal((await post('/api/agent/commands',{command:'familia',focus:null})).status,200);

 }finally{await app.locals.centralAgent?.stop();await new Promise<void>(resolve=>server.close(()=>resolve()));store.close();}
});
