import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {CentralAgent} from '../server/agent.ts';
import {AgentTools} from '../server/agent-tools.ts';

test('image and PDF originals are passed as typed inline data without losing bytes',()=>{
 const s=openStore(':memory:');try{
  for(const [name,mimeType,bytes] of [
   ['receipt.png','image/png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jG1kAAAAASUVORK5CYII=','base64')],
   ['letter.pdf','application/pdf',Buffer.from('%PDF-1.4\n% synthetic transport fixture\n%%EOF')],
  ] as const){
   const data=bytes.toString('base64'),file=s.documents.upload({name,mimeType,data,idempotencyKey:name});
   assert.deepEqual(s.documents.parts(file.id)[1],{inlineData:{mimeType,data}});
   assert.deepEqual(s.documents.file(file.id).bytes,bytes);
   assert.equal(s.documents.list().length,0);
  }
 }finally{s.close();}
});

test('attachments keep original bytes, validate content and become searchable documents only on save',()=>{
 const s=openStore(':memory:');try {
  const input={name:'carta.txt',mimeType:'text/plain',data:Buffer.from('Carta de prueba').toString('base64'),idempotencyKey:'upload'};
  const file=s.documents.upload(input);assert.equal(s.documents.list().length,0);
  assert.equal(s.documents.upload(input).id,file.id);
  assert.equal(s.documents.file(file.id).bytes.toString(),'Carta de prueba');
  const saved=s.documents.save(file.id,'Carta','Carta de prueba','turn');
  assert.equal(saved.saved,true);assert.equal(s.documents.list()[0].text,'Carta de prueba');
  assert.equal(s.documents.save(file.id,'Carta','Carta de prueba','turn').id,file.id);
  assert.throws(()=>s.documents.upload({...input,mimeType:'image/png',idempotencyKey:'bad'}),/contenido/i);
  assert.throws(()=>s.documents.upload({...input,data:'not base64',idempotencyKey:'invalid'}));
  assert.throws(()=>s.documents.upload({...input,name:'otra.txt',idempotencyKey:'upload'}),/clave/i);
 }finally{s.close();}
});

test('chat reads the attached original, saves it on instruction and binds retries to the same files',async()=>{
 const s=openStore(':memory:');try {
  s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  const file=s.documents.upload({name:'carta.txt',mimeType:'text/plain',data:Buffer.from('Carta: cita el viernes').toString('base64'),idempotencyKey:'file'});
  const text='Guarda esta carta en documentos';let calls=0;
  const agent=new CentralAgent(s,{async generate(input){assert.ok(JSON.stringify(input.contents).includes('Carta: cita el viernes'));return {content:{role:'model',parts:calls++===0?[{functionCall:{name:'save_document',args:{fileId:file.id,title:'Carta',text:'Cita el viernes',clarity:'clear',instructionQuote:text,question:''}}}]:[{text:'Carta guardada.'}]},inputTokens:1,outputTokens:1};}});
  const reply=await agent.send({text,idempotencyKey:'save',attachmentIds:[file.id]},'web');
  assert.equal(reply.agent?.status,'complete',reply.reply);assert.equal(s.documents.list().length,1);assert.equal(reply.attachments?.[0].name,'carta.txt');
  await assert.rejects(()=>agent.send({text,idempotencyKey:'save',attachmentIds:[]},'web'),/contenido|archivos/i);
 }finally{s.close();}
});

test('an analyzed attachment can be read and saved in a later turn, but an unrelated staged ID cannot',async()=>{
 const s=openStore(':memory:');try {
  s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  const file=s.documents.upload({name:'recibo.txt',mimeType:'text/plain',data:Buffer.from('Total 19000 COP').toString('base64'),idempotencyKey:'receipt'});let step=0;
  const agent=new CentralAgent(s,{async generate(){step++;return {content:{role:'model',parts:step===1?[{text:'El total es 19000 COP.'}]:step===2?[{functionCall:{name:'read_document',args:{fileId:file.id}}}]:step===3?[{functionCall:{name:'save_document',args:{fileId:file.id,title:'Recibo',text:'Total 19000 COP',clarity:'clear',instructionQuote:'Guárdalo en documentos',question:''}}}]:[{text:'Guardado.'}]},inputTokens:1,outputTokens:1};}});
  await agent.send({text:'Lee este recibo',attachmentIds:[file.id],idempotencyKey:'read'},'web');
  const result=await agent.send({text:'Guárdalo en documentos',idempotencyKey:'save'},'web');assert.equal(result.agent?.status,'complete',result.reply);assert.equal(s.documents.list().length,1);
  const other=s.documents.upload({name:'otro.txt',mimeType:'text/plain',data:Buffer.from('Privado').toString('base64'),idempotencyKey:'other'});
  assert.throws(()=>new AgentTools(s).read('read_document',{fileId:other.id}),/no disponible/);
 }finally{s.close();}
});
