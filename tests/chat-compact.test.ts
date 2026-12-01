import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {CentralAgent} from '../server/agent.ts';
test('explicit compaction saves semantic memory, preserves originals and feeds the next turn',async()=>{
 const s=openStore(':memory:');try {
  s.sendCommand({text:'Recuerda mi proyecto de diseño',idempotencyKey:'original'});
  s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  const original=s.listChat()[0];let calls=0;
  const agent=new CentralAgent(s,{async generate(input){calls++;if(calls===1){assert.equal(input.tools,false);assert.match(JSON.stringify(input.contents),/proyecto de diseño/);}else{assert.match(JSON.stringify(input.contents),/Proyecto de diseño pendiente/);assert.ok(!input.contents.some(c=>c.parts.some(p=>p.text===original.text)));}return {content:{role:'model',parts:[{text:calls===1?'Proyecto de diseño pendiente.':'Continuamos.'}]},inputTokens:1,outputTokens:1};}});
  const memory=await agent.compact();assert.equal(memory?.summary,'Proyecto de diseño pendiente.');assert.ok(memory?.compactedIds?.includes(original.id));assert.equal(s.listChat().length,1);
  await agent.compact();assert.equal(calls,1);
  await agent.send({text:'Continúa con el proyecto',idempotencyKey:'next'},'web');assert.equal(calls,2);
 }finally{s.close();}
});
test('failed semantic compaction retains previous memory and all messages',async()=>{
 const s=openStore(':memory:');try {
  s.sendCommand({text:'Un pendiente',idempotencyKey:'one'});s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  const agent=new CentralAgent(s,{async generate(){throw new Error('offline');}});
  await assert.rejects(()=>agent.compact());assert.equal(s.chatMemory.context(),undefined);assert.equal(s.listChat().length,1);
 }finally{s.close();}
});
