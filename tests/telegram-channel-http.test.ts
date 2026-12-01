import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {openStore} from '../server/store.ts';
import {createApp} from '../server/app.ts';

test('channel status distinguishes verified token from live polling and pause route requires CSRF',async()=>{
 const s=openStore(':memory:'),server=createServer();await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${(server.address() as any).port}`;
 s.connectors.telegram.save({name:'Test',token:'123456789:'+'A'.repeat(35),chatId:'12345',userId:'12345',timeZone:'America/Bogota',version:1,verifiedAt:'2026-12-01T00:00:00Z',username:'test_bot',botId:'123456789'});
 const app=createApp(s,{origin,telegramTransport:async()=>new Response(JSON.stringify({ok:true,result:[]}))});server.on('request',app);
 try{
  const before=await (await fetch(origin+'/api/bot')).json() as any;assert.equal(before.receiving,false);assert.equal(before.receiverEnabled,true);
  await app.locals.telegramChannel.run();const after=await (await fetch(origin+'/api/bot')).json() as any;assert.equal(after.receiving,true);assert.ok(after.lastPollAt);
  const body=JSON.stringify({enabled:false,version:after.channelVersion}),headers={Origin:origin,'Content-Type':'application/json'};
  assert.equal((await fetch(origin+'/api/bot/channel',{method:'POST',headers,body})).status,403);
  const session=await (await fetch(origin+'/api/session')).json() as any;
  const paused=await fetch(origin+'/api/bot/channel',{method:'POST',headers:{...headers,'X-CodosBrain-Token':session.token},body});assert.equal(paused.status,200);assert.equal((await paused.json() as any).receiverEnabled,false);
 }finally{await app.locals.telegramChannel?.stop();await new Promise<void>(r=>server.close(()=>r()));s.close();}
});
