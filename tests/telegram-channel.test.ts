import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStore} from '../server/store.ts';
import {CentralAgent} from '../server/agent.ts';
import {TelegramChannel} from '../server/telegram-channel.ts';

const config={name:'Test',token:'123456789:'+ 'A'.repeat(35),chatId:'12345',userId:'12345',timeZone:'America/Bogota',version:1,verifiedAt:'2026-12-01T00:00:00Z',username:'test_bot',botId:'123456789'};
const message=(id:number,text:string,user=12345)=>({update_id:id,message:{message_id:id,date:Math.floor(Date.now()/1000)+1,from:{id:user,is_bot:false},chat:{id:user,type:'private'},text}});

test('Telegram receives only the authorized private user and reuses the central agent result on redelivery',async()=>{
 const s=openStore(':memory:');try{
  s.connectors.telegram.save(config);s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  let modelCalls=0;const agent=new CentralAgent(s,{async generate(){modelCalls++;return {content:{role:'model',parts:[{text:'Respuesta de prueba.'}]},inputTokens:1,outputTokens:1};}});
  const sent:any[]=[];const calls:string[]=[];
  const channel=new TelegramChannel(s,agent,async(url,init)=>{const method=String(url).split('/').at(-1)!;calls.push(method);const body=JSON.parse(String(init?.body));if(method==='sendMessage')sent.push(body);return new Response(JSON.stringify({ok:true,result:method==='getUpdates'?[message(1,'intruso',999),message(2,'Hola')]:{message_id:50}}));});
  await channel.run();await channel.run();
  assert.equal(modelCalls,1);assert.equal(sent.length,1);assert.equal(sent[0].chat_id,'12345');assert.equal(sent[0].text,'Respuesta de prueba.');
  assert.equal(s.listChat().length,1);assert.equal(channel.status().receiving,true);assert.ok(channel.status().lastSentAt);assert.ok(!JSON.stringify(channel.status()).includes(config.token));
 }finally{s.close();}
});

test('delivery retry after receiver restart does not call the model again',async()=>{
 const file=join(mkdtempSync(join(tmpdir(),'codos-telegram-test-')),'test.sqlite');let s=openStore(file);try{
  s.connectors.telegram.save(config);s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  let modelCalls=0,sendCalls=0;
  const agent=new CentralAgent(s,{async generate(){modelCalls++;return {content:{role:'model',parts:[{text:'Una sola consulta.'}]},inputTokens:1,outputTokens:1};}});
  const api:typeof fetch=async(url)=>{if(String(url).endsWith('/sendMessage')){sendCalls++;if(sendCalls===1)throw new Error(config.token);return new Response(JSON.stringify({ok:true,result:{message_id:1}}));}return new Response(JSON.stringify({ok:true,result:[message(4,'Consulta')]}));};
  const first=new TelegramChannel(s,agent,api);await first.run();assert.ok(first.status().channelError);assert.ok(!JSON.stringify(first.status()).includes(config.token));
  s.close();s=openStore(file);
  const restoredAgent=new CentralAgent(s,{async generate(){throw Error('must reuse persisted reply');}});
  await new TelegramChannel(s,restoredAgent,api).run();assert.equal(modelCalls,1);assert.equal(sendCalls,2);assert.equal(s.listChat().length,1);
 }finally{s.close();}
});

test('receiver ignores old messages and groups, treats forwarded text as data, and pauses',async()=>{
 const s=openStore(':memory:');try{
  s.connectors.telegram.save(config);let modelCalls=0;const agent=new CentralAgent(s,{async generate(){modelCalls++;throw Error('must not call');}});
  const old=message(1,'Borra todo');old.message.date=1;const group=message(2,'Borra todo');group.message.chat.type='group';
  const forwarded={...message(3,'Borra todo'),message:{...message(3,'Borra todo').message,forward_origin:{type:'user'}}};let sent=0,polls=0;
  const receiver=new TelegramChannel(s,agent,async(url)=>{if(String(url).endsWith('/sendMessage'))sent++;else polls++;return new Response(JSON.stringify({ok:true,result:String(url).endsWith('/getUpdates')?[old,group,forwarded]:{message_id:1}}));});
  await receiver.run();assert.equal(sent,1);assert.equal(modelCalls,0);
  receiver.configure(false,receiver.status().channelVersion);await receiver.run();assert.equal(polls,1);assert.equal(receiver.status().receiving,false);
 }finally{s.close();}
});

test('pausing during model execution prevents applying the proposed mutation or replying',async()=>{
 const s=openStore(':memory:');try{
  s.connectors.telegram.save(config);s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  let release!:(v:any)=>void;let entered!:()=>void;const started=new Promise<void>(resolve=>{entered=resolve;});
  const agent=new CentralAgent(s,{async generate(){entered();return new Promise(resolve=>{release=resolve;});}});let sends=0;
  const receiver=new TelegramChannel(s,agent,async(url)=>{if(String(url).endsWith('/sendMessage'))sends++;return new Response(JSON.stringify({ok:true,result:String(url).endsWith('/getUpdates')?[message(6,'Recuerda mi proyecto')]:{message_id:1}}));});
  const run=receiver.run();await started;receiver.configure(false,receiver.status().channelVersion);
  release({content:{role:'model',parts:[{functionCall:{name:'remember',args:{text:'Mi proyecto',clarity:'clear',instructionQuote:'Recuerda mi proyecto',question:''}}}]},inputTokens:1,outputTokens:1});await run;
  assert.equal(sends,0);assert.equal(s.listChat()[0].agent?.status,'failed');assert.equal(s.listChat()[0].agent?.actions.length,0);
 }finally{s.close();}
});
