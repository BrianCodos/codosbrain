import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {CentralAgent} from '../server/agent.ts';
import {GeminiAgent} from '../server/agent-model.ts';
import {TelegramChannel} from '../server/telegram-channel.ts';
import {messageMedia} from '../server/telegram-media.ts';
const config={name:'Test',token:'123456789:'+'A'.repeat(35),chatId:'12345',userId:'12345',timeZone:'America/Bogota',version:1,verifiedAt:'2026-12-01T00:00:00Z',username:'test_bot',botId:'123456789'};
const formats=[{mime:'audio/ogg',extension:'ogg',modelMime:'audio/ogg',bytes:Buffer.from('OggSsynthetic')},{mime:'audio/mpeg',extension:'mp3',modelMime:'audio/mpeg',bytes:Buffer.from('ID3synthetic')},{mime:'audio/mp4',extension:'m4a',modelMime:'audio/m4a',bytes:Buffer.from([0,0,0,16,...Buffer.from('ftypM4A synthetic')])}];
for(const format of formats)test(`Telegram voice ${format.mime}: conserva el original sin texto y lo entrega al modelo al pedir transcripción`,async()=>{
 const s=openStore(':memory:');let poll=0,downloads=0,modelCalls=0;const replies:string[]=[];
 try{
  s.connectors.telegram.save(config);s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:10});s.agent.configure(true,0);
  const message={message_id:1,date:Math.floor(Date.now()/1000)+1,from:{id:12345,is_bot:false},chat:{id:12345,type:'private'},voice:{file_id:'voice-id',duration:4,mime_type:format.mime,file_size:format.bytes.length}};
  const model=new GeminiAgent(async(_url,init)=>{
   modelCalls++;const body=JSON.parse(String(init?.body));let parts:any[];
   if(modelCalls===1){const file=s.listChat().find(row=>row.attachments?.length)?.attachments![0];assert.ok(file);parts=[{functionCall:{name:'read_document',args:{fileId:file.id}}}];}
   else {const audio=body.contents.flatMap((c:any)=>c.parts).find((p:any)=>p.inlineData);assert.ok(audio);assert.equal(audio.inlineData.mimeType,format.modelMime);assert.equal(audio.inlineData.data,format.bytes.toString('base64'));parts=[{text:'Transcripción sintética de prueba.'}];}
   return Response.json({candidates:[{finishReason:'STOP',content:{role:'model',parts}}]});
  });
  const channel=new TelegramChannel(s,new CentralAgent(s,model),async(url,init)=>{
   if(String(url).includes('/file/bot')){downloads++;return new Response(format.bytes);}
   const method=String(url).split('/').at(-1);if(method==='sendMessage')replies.push(JSON.parse(String(init?.body)).text);
   const updates=poll++===0?[{update_id:1,message}]:[{update_id:2,message:{message_id:2,date:message.date,from:message.from,chat:message.chat,text:'Transcribe la nota de voz anterior'}}];
   return Response.json({ok:true,result:method==='getUpdates'?updates:method==='getFile'?{file_path:'voice/file.'+format.extension,file_size:format.bytes.length}:{message_id:1}});
  });
  await channel.run();assert.equal(modelCalls,0);assert.match(replies[0],/Qué quieres hacer/);
  const file=s.listChat()[0].attachments?.[0];assert.ok(file);assert.equal(file.mimeType,format.mime);assert.equal(file.name,'nota-de-voz.'+format.extension);assert.deepEqual(s.documents.file(file.id).bytes,format.bytes);
  await channel.run();await channel.run();assert.equal(modelCalls,2);assert.equal(downloads,1);assert.equal(replies.length,2);assert.equal(replies[1],'Transcripción sintética de prueba.');assert.equal(s.notes.list().length,0);
 }finally{s.close();}
});
test('voice valida MIME y límite, y admite OGG cuando Telegram omite MIME',()=>{
 assert.equal(messageMedia({voice:{file_id:'id'}})?.mimeType,'audio/ogg');
 assert.equal(messageMedia({voice:{file_id:'id',mime_type:'audio/opus'}})?.mimeType,'audio/ogg');
 assert.throws(()=>messageMedia({voice:{file_id:'id',mime_type:'text/html'}}),/Formato/);
 assert.throws(()=>messageMedia({voice:{file_id:'id',mime_type:'audio/ogg',file_size:6*1024*1024+1}}),/6 MB/);
});
