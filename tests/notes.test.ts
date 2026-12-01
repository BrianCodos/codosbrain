import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {AgentTools} from '../server/agent-tools.ts';
import {CentralAgent} from '../server/agent.ts';

test('notes preserve originals, support versioned edits/archive and do not duplicate retries',()=>{
 const s=openStore(':memory:');try{
  const file=s.documents.upload({name:'idea.txt',mimeType:'text/plain',data:Buffer.from('Original').toString('base64'),idempotencyKey:'file'});
  const input={title:'Idea',text:'Un proyecto',fileIds:[file.id],idempotencyKey:'note'};
  const note=s.notes.create(input,'Web');assert.equal(s.notes.create(input,'Web').id,note.id);assert.equal(s.notes.list().length,1);
  assert.throws(()=>s.notes.create({...input,title:'Otra'},'Web'),/clave/i);
  assert.throws(()=>s.notes.create({...input,fileIds:['missing'],idempotencyKey:'other'},'Web'),/Archivo/);
  const edited=s.notes.edit(note.id,{text:'Corregido',version:note.version});assert.deepEqual(edited.fileIds,[file.id]);assert.equal(edited.source,'Web');
  assert.throws(()=>s.notes.edit(note.id,{text:'Obsoleto',version:note.version}),/cambió/);
  assert.equal(s.notes.edit(note.id,{archived:true,version:edited.version}).archived,true);
  assert.equal(s.documents.file(file.id).bytes.toString(),'Original');
  assert.equal(new AgentTools(s).read('search_records',{scope:'notes',query:'Corregido'}).records.length,1);
 }finally{s.close();}
});

test('audio originals are validated and passed to the model as typed audio',()=>{
 const s=openStore(':memory:');try{
  const bytes=Buffer.from('OggS\0\x02synthetic audio fixture','binary');
  const file=s.documents.upload({name:'voz.ogg',mimeType:'audio/ogg',data:bytes.toString('base64'),idempotencyKey:'voice'});
  assert.deepEqual(s.documents.file(file.id).bytes,bytes);assert.deepEqual(s.documents.parts(file.id)[1],{inlineData:{mimeType:'audio/ogg',data:bytes.toString('base64')}});
  assert.throws(()=>s.documents.upload({name:'bad.mp3',mimeType:'audio/mpeg',data:Buffer.from('not audio').toString('base64'),idempotencyKey:'bad'}),/contenido/i);
 }finally{s.close();}
});

test('/nota stores explicit text without an AI provider and remains accessible in the chat',async()=>{
 const s=openStore(':memory:');try{
  const agent=new CentralAgent(s,{async generate(){throw Error('No provider for explicit notes');}});
  const entry=await agent.send({text:'/nota Idea para el proyecto',idempotencyKey:'note'},'telegram');
  assert.equal(s.notes.list().length,1);assert.match(entry.reply,/Nota guardada/);
  await agent.send({text:'/nota Idea para el proyecto',idempotencyKey:'note'},'telegram');assert.equal(s.notes.list().length,1);
 }finally{s.close();}
});

test('agent notes only link attached or consulted originals and require a current version for edits',()=>{
 const s=openStore(':memory:');try{
  const doc=s.documents.upload({name:'idea.txt',mimeType:'text/plain',data:Buffer.from('Anotación').toString('base64'),idempotencyKey:'file'}),tools=new AgentTools(s);
  const turn=s.agent.begin('web','create','Guarda una nota');
  const input={scope:'notes',operation:'create',ref:'',version:0,dataJson:JSON.stringify({title:'Idea',text:'Proyecto',fileIds:[doc.id]}),clarity:'clear',instructionQuote:'Guarda una nota',question:''};
  assert.throws(()=>tools.propose(turn.id,'manage_record',input),/Adjunta|consulta/i);
  s.documents.save(doc.id,'Idea','Texto','Web');tools.read('read_document',{fileId:doc.id},turn.id);tools.propose(turn.id,'manage_record',input);tools.applyClear(turn.id);
  const note=s.notes.list()[0];assert.deepEqual(note.fileIds,[doc.id]);
  const edit=s.agent.begin('web','edit','Edita la nota');tools.read('get_record',{ref:'notes:'+note.id},edit.id);
  tools.propose(edit.id,'manage_record',{...input,operation:'edit',ref:'notes:'+note.id,version:note.version,dataJson:JSON.stringify({text:'Texto corregido'}),instructionQuote:'Edita la nota'});tools.applyClear(edit.id);
  assert.equal(s.notes.get(note.id).text,'Texto corregido');assert.deepEqual(s.notes.get(note.id).fileIds,[doc.id]);
 }finally{s.close();}
});
