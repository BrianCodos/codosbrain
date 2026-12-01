import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {openStore} from '../server/store.ts';
import {createApp} from '../server/app.ts';
test('file upload/download and explicit compaction use protected routes and preserve bytes',async()=>{
 const store=openStore(':memory:'),server=createServer();await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
 const origin=`http://127.0.0.1:${(server.address() as any).port}`,app=createApp(store,{origin,agentModel:{async generate(){return {content:{role:'model',parts:[{text:'Resumen breve.'}]},inputTokens:1,outputTokens:1};}}});server.on('request',app);
 try {
  const token=(await (await fetch(origin+'/api/session')).json() as any).token;
  const post=(path:string,body:any,secure=true)=>fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(secure?{'X-CodosBrain-Token':token}:{})},body:JSON.stringify(body)});
  const file={name:'nota.txt',mimeType:'text/plain',data:Buffer.from('Texto de prueba').toString('base64'),idempotencyKey:'file'};
  assert.equal((await post('/api/chat/attachments',file,false)).status,403);
  const response=await post('/api/chat/attachments',file);assert.equal(response.status,201);const doc=await response.json() as any;
  const download=await fetch(origin+'/api/documents/'+doc.id+'/file');assert.equal(await download.text(),'Texto de prueba');assert.match(download.headers.get('content-disposition')??'',/attachment/);
  assert.deepEqual(await (await fetch(origin+'/api/documents')).json(),[]);
  store.sendCommand({text:'Un proyecto pendiente',idempotencyKey:'chat'});store.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});store.agent.configure(true,0);
  assert.equal((await post('/api/chat/compact',{},false)).status,403);
  assert.equal((await post('/api/chat/compact',{})).status,200);
  assert.equal((await (await fetch(origin+'/api/chat/context')).json() as any).summary,'Resumen breve.');
 }finally{await app.locals.centralAgent.stop();await new Promise<void>(r=>server.close(()=>r()));store.close();}
});
