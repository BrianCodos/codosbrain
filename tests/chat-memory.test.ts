import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
test('compactación durable: origen, consulta, reintento y corrección preservada',()=>{
 const s=openStore(':memory:');try{
  s.sendCommand({text:'Prefiero reuniones por la mañana.',idempotencyKey:'one'});
  const first=s.chatMemory.list()[0]; assert.match(first.summary,/reuniones/);assert.equal(first.sources.length,1);
  s.sendCommand({text:'Prefiero reuniones por la mañana.',idempotencyKey:'one'});assert.equal(s.chatMemory.list()[0].sources.length,1);
  s.chatMemory.edit(first.id,{summary:'Ahora prefiero reuniones por la tarde.',version:first.version});
  s.sendCommand({text:'Mi proyecto se llama Jardín.',idempotencyKey:'two'});
  assert.equal(s.chatMemory.list().length,2);assert.match(s.chatMemory.list()[0].summary,/tarde/);
  const reply=s.sendCommand({text:'/memoria tarde',idempotencyKey:'query'}).reply;assert.match(reply,/tarde/);assert.equal(s.chatMemory.list().length,2);
  assert.throws(()=>s.chatMemory.edit(first.id,{summary:'old',version:first.version}));
  assert.match(s.chatMemory.markdown(first.id),/Prefiero reuniones por la mañana/);
  s.chatMemory.setPersonality({instructions:'Responde de forma breve y cercana.'});assert.match(s.chatMemory.personality().instructions,/cercana/);
 }finally{s.close();}
});
test('compactación: lotes limitados, fuentes completas y comandos fuera de los recuerdos',()=>{
 const s=openStore(':memory:');try{
  for(let i=0;i<17;i++)s.sendCommand({text:`Mensaje ${i}: ${'detalle '.repeat(100)}`,idempotencyKey:'batch-'+i});
  const docs=s.chatMemory.list();assert.equal(docs.length,3);assert.deepEqual(docs.map(d=>d.sources.length),[8,8,1]);
  assert.ok(docs.every(d=>d.summary.length<1800));assert.equal(docs[0].sources[0].text,s.listChat()[0].text);
  s.sendCommand({text:'/memoria detalle',idempotencyKey:'search'});assert.equal(s.chatMemory.list().length,3);
 }finally{s.close();}
});
