import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {openStore} from '../server/store.ts';import {CentralAgent} from '../server/agent.ts';import {TelegramChannel} from '../server/telegram-channel.ts';
import {messageMedia} from '../server/telegram-media.ts';
const config={name:'Test',token:'123456789:'+'A'.repeat(35),chatId:'12345',userId:'12345',timeZone:'America/Bogota',version:1,verifiedAt:'2026-12-01T00:00:00Z',username:'test_bot',botId:'123456789'};
const photo=(id:number,caption='',album='album-one',user=12345)=>({update_id:id,message:{message_id:id,date:Math.floor(Date.now()/1000)+1,from:{id:user,is_bot:false},chat:{id:user,type:'private'},media_group_id:album,photo:[{file_id:'small-'+id,file_size:4,width:10,height:10},{file_id:'large-'+id,file_size:4,width:100,height:100}],caption}});
test('elige la foto con más resolución, independientemente del orden de variantes',()=>{
 const message=photo(1).message;message.photo.reverse();assert.equal(messageMedia(message)?.fileId,'large-1');
});
test('un álbum cerrado para análisis no cambia de archivos durante un reintento',()=>{
 const s=openStore(':memory:');try{
 const first={id:1,epoch:1,text:'Compara',sent:0,done:false,mediaGroupId:'album',media:messageMedia(photo(1).message)};
 s.telegramDelivery.addAlbum('test',first,100);const pending=s.telegramDelivery.pending('test')[0];
 s.telegramDelivery.put('test',{...pending,sealed:true});
 s.telegramDelivery.addAlbum('test',{...first,id:2,media:messageMedia(photo(2).message)},200);
 const rows=s.telegramDelivery.pending('test');assert.equal(rows.length,2);assert.equal(rows[0].items?.length,1);assert.match(rows[1].notice??'',/Reenvía el álbum completo/);
 }finally{s.close();}
});
test('álbum repartido entre polls y reinicio llega como un turno con diez originales y una respuesta',async()=>{
 const path=join(mkdtempSync(join(tmpdir(),'codos-album-')),'test.sqlite');let s=openStore(path);let now=Date.now(),poll=0,calls=0,downloads=0;const sent:string[]=[];
 const model={async generate(input:any){calls++;assert.equal(input.contents.at(-1).parts.filter((p:any)=>p.inlineData).length,10);assert.equal(input.contents.at(-1).parts.at(-1).text,'Compara las imágenes');return {content:{role:'model' as const,parts:[{text:'Comparación sintética.'}]},inputTokens:1,outputTokens:1};}};
 const api:typeof fetch=async(url,init)=>{if(String(url).includes('/file/bot')){downloads++;return new Response(new Uint8Array([255,216,255,224]));}const method=String(url).split('/').at(-1),body=JSON.parse(String(init?.body));if(method==='sendMessage')sent.push(body.text);let result:any={message_id:1};if(method==='getUpdates'){poll++;result=poll===1?[photo(1,'intruso','album-one',999),...Array.from({length:4},(_,i)=>photo(i+2,i===0?'Compara las imágenes':''))]:poll===2?Array.from({length:6},(_,i)=>photo(i+6)):[];}if(method==='getFile'){assert.match(body.file_id,/large/);result={file_path:'photos/'+body.file_id+'.jpg',file_size:4};}return Response.json({ok:true,result});};
 try{s.connectors.telegram.save(config);s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
 let channel=new TelegramChannel(s,new CentralAgent(s,model),api,()=>{},()=>now);await channel.run();assert.equal(calls,0);now+=1000;await channel.run();assert.equal(calls,0);await channel.stop();s.close();s=openStore(path);
 now+=3000;channel=new TelegramChannel(s,new CentralAgent(s,model),api,()=>{},()=>now);await channel.run();await channel.run();assert.equal(calls,1);assert.equal(downloads,10);assert.deepEqual(sent,['Comparación sintética.']);assert.equal(s.listChat().length,1);assert.equal(s.listChat()[0].attachments?.length,10);
 }finally{s.close();}
});
test('un archivo inválido invalida el álbum completo; no analiza ni guarda una parte como éxito',async()=>{
 const s=openStore(':memory:');let now=Date.now(),polls=0,downloads=0;const sent:string[]=[];try{s.connectors.telegram.save(config);const bad=photo(2);bad.message.photo[1].file_size=7*1024*1024;
 const channel=new TelegramChannel(s,new CentralAgent(s,{async generate(){throw Error('No debe analizar parte del álbum');}}),async(url,init)=>{const method=String(url).split('/').at(-1);if(method==='sendMessage')sent.push(JSON.parse(String(init?.body)).text);if(method==='getFile')downloads++;return Response.json({ok:true,result:method==='getUpdates'?(polls++===0?[photo(1,'Lee ambas'),bad]:[]):{message_id:1}});},()=>{},()=>now);
 await channel.run();now+=3000;await channel.run();assert.equal(sent.length,1);assert.match(sent[0],/6 MB|álbum/);assert.equal(downloads,0);assert.equal(s.listChat().length,0);
 }finally{s.close();}
});
test('álbum sin instrucción conserva ambos archivos y pregunta una sola vez sin consumir IA',async()=>{
 const s=openStore(':memory:');let now=Date.now(),polls=0;const sent:string[]=[];try{s.connectors.telegram.save(config);
 const channel=new TelegramChannel(s,new CentralAgent(s,{async generate(){throw Error('No debe consumir IA');}}),async(url,init)=>{
  if(String(url).includes('/file/bot'))return new Response(new Uint8Array([255,216,255,224]));
  const method=String(url).split('/').at(-1);if(method==='sendMessage')sent.push(JSON.parse(String(init?.body)).text);
  return Response.json({ok:true,result:method==='getUpdates'?(polls++===0?[photo(1),photo(2)]:[]):method==='getFile'?{file_path:'photos/photo.jpg',file_size:4}:{message_id:1}});
 },()=>{},()=>now);
 await channel.run();now+=3000;await channel.run();await channel.run();assert.equal(sent.length,1);assert.match(sent[0],/Qué quieres hacer/);assert.equal(s.listChat().length,1);assert.equal(s.listChat()[0].attachments?.length,2);assert.equal(s.notes.list().length,0);
 }finally{s.close();}
});
