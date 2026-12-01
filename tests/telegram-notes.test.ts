import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {CentralAgent} from '../server/agent.ts';
import {TelegramChannel} from '../server/telegram-channel.ts';
const config={name:'Test',token:'123456789:'+'A'.repeat(35),chatId:'12345',userId:'12345',timeZone:'America/Bogota',version:1,verifiedAt:'2026-12-01T00:00:00Z',username:'test_bot',botId:'123456789'};
const update=(id:number,user=12345)=>({update_id:id,message:{message_id:id,date:Math.floor(Date.now()/1000)+1,from:{id:user,is_bot:false},chat:{id:user,type:'private'},voice:{file_id:'voice-id',file_size:12,mime_type:'audio/ogg'},caption:'Idea del proyecto'}});

test('Telegram voice becomes one note with the original audio, without AI or downloads for strangers',async()=>{
 const s=openStore(':memory:');try{
  s.connectors.telegram.save(config);let downloads=0,gets=0;const replies:string[]=[];
  const channel=new TelegramChannel(s,new CentralAgent(s,{async generate(){throw Error('No AI needed');}}),async(url,options)=>{
   assert.equal(options?.redirect,'error');if(String(url).includes('/file/bot')){downloads++;return new Response(Buffer.from('OggS12345678'));}
   const method=String(url).split('/').at(-1),body=JSON.parse(String(options?.body));if(method==='getFile')gets++;if(method==='sendMessage')replies.push(body.text);
   return new Response(JSON.stringify({ok:true,result:method==='getUpdates'?[update(1,999),update(2)]:method==='getFile'?{file_path:'voice/file_1.oga',file_size:12}:{message_id:1}}));
  });
  await channel.run();await channel.run();assert.equal(s.notes.list().length,1);assert.equal(downloads,1);assert.equal(gets,1);assert.match(replies[0],/Nota guardada/);
  const note=s.notes.list()[0];assert.equal(note.text,'Idea del proyecto');assert.equal(note.source,'Telegram');assert.equal(s.documents.file(note.fileIds[0]).bytes.toString(),'OggS12345678');
 }finally{s.close();}
});

test('Telegram rejects unsafe download paths without making a file request',async()=>{
 const s=openStore(':memory:');try{
  s.connectors.telegram.save(config);let downloads=0;const replies:string[]=[];
  const channel=new TelegramChannel(s,new CentralAgent(s),async(url,options)=>{if(String(url).includes('/file/bot'))downloads++;const method=String(url).split('/').at(-1);if(method==='sendMessage')replies.push(JSON.parse(String(options?.body)).text);return new Response(JSON.stringify({ok:true,result:method==='getUpdates'?[update(1)]:method==='getFile'?{file_path:'../secret',file_size:12}:{message_id:1}}));});
  await channel.run();assert.equal(downloads,0);assert.equal(s.notes.list().length,0);assert.match(replies[0],/archivo/i);
 }finally{s.close();}
});
