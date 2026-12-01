import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
import { CentralAgent } from '../server/agent.ts';
import type { AgentModel } from '../server/agent-model.ts';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';

test('central engine consults, proposes, preserves history and does not repeat a turn or execute model-supplied confirmations',async()=>{
 const s=openStore(':memory:');let calls=0;
 const model:AgentModel={async generate(input){calls++;assert.ok(!input.system.includes('synthetic-key'));
  if(calls===1)return {content:{role:'model',parts:[{functionCall:{name:'search_records',args:{scope:'memories',query:'mañana'},id:'read'},thoughtSignature:'signature'}]},inputTokens:10,outputTokens:3};
  if(calls===2){assert.equal(input.contents.at(-2)?.parts[0].thoughtSignature,'signature');return {content:{role:'model',parts:[{functionCall:{name:'remember',args:{text:'Prefiero reuniones por la mañana.'},id:'write'}}]},inputTokens:20,outputTokens:4};}
  return {content:{role:'model',parts:[{text:'He guardado el recuerdo.'}]},inputTokens:10,outputTokens:5};
 }};
 try{
  const agent=new CentralAgent(s,model);
  await assert.rejects(()=>agent.send({text:'Hola',idempotencyKey:'off'},'web'),/Configura|Activa/);assert.equal(calls,0);
  s.connectors.configure({apiKey:'synthetic-key',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  const input={text:'Recuerda que prefiero reuniones por la mañana.',idempotencyKey:'one'};
  const [reply,duplicate]=await Promise.all([agent.send(input,'web'),agent.send(input,'web')]);
  assert.equal(reply.id,duplicate.id);assert.equal(calls,3);assert.match(reply.reply,/propuesta/i);
  assert.equal(s.listMemories().length,0);assert.equal(reply.agent?.actions.length,1);
  assert.equal(s.listChat().length,1);assert.equal(s.chatMemory.list().length,1);
  await agent.send(input,'web');assert.equal(calls,3);
  assert.throws(()=>agent.decide(reply.agent!.actions[0].id,'true' as any));
  agent.decide(reply.agent!.actions[0].id,true);assert.equal(s.listMemories().length,1);
  assert.equal(s.listChat()[0].agent?.actions[0].status,'applied');
 }finally{s.close();}
});

test('provider failures and tool loops stop without changing personal records',async()=>{
 const s=openStore(':memory:');try{
  s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  const agent=new CentralAgent(s,{async generate(){throw new Error('provider raw error with secret');}});
  const failed=await agent.send({text:'Consulta',idempotencyKey:'fail'},'web');
  assert.equal(failed.agent?.status,'failed');assert.ok(!failed.reply.includes('secret'));assert.equal(s.listExpenses().length,0);
  let calls=0;const loop=new CentralAgent(s,{async generate(){calls++;return {content:{role:'model',parts:[{functionCall:{name:'confirm_action',args:{}}}]},inputTokens:1,outputTokens:1};}});
  const result=await loop.send({text:'Bucle',idempotencyKey:'loop'},'web');
  assert.equal(result.agent?.status,'failed');assert.ok(calls<=5);assert.equal(s.agent.actions().length,0);
 }finally{s.close();}
});

test('completed proposals survive a real database restart and confirmation replay',async()=>{
 const file=join(mkdtempSync(join(process.cwd(),'.test-data/agent-restart-')),'agent.sqlite');
 let s=openStore(file);let calls=0;
 const model:AgentModel={async generate(){calls++;return {content:{role:'model',parts:calls===1?[{functionCall:{name:'remember',args:{text:'Prefiero respuestas breves.'}}}]:[{text:'Propuesta preparada.'}]},inputTokens:1,outputTokens:1};}};
 const input={text:'Recuerda mi preferencia por respuestas breves.',idempotencyKey:'restart'};
 try{
  s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  const first=await new CentralAgent(s,model).send(input,'web');const actionId=first.agent!.actions[0].id;
  s.close();s=openStore(file);
  const restored=new CentralAgent(s,model);const replay=await restored.send(input,'web');
  assert.equal(replay.id,first.id);assert.equal(calls,2);assert.equal(replay.agent?.actions[0].status,'pending');
  restored.decide(actionId,true);
  s.close();s=openStore(file);
  new CentralAgent(s,model).decide(actionId,true);
  assert.equal(s.listMemories().length,1);assert.equal(s.listChat().length,1);
  assert.equal(s.listChat()[0].agent?.actions[0].status,'applied');
 }finally{s.close();}
});

test('pausing an in-flight turn cancels its proposals before the provider response can complete it',async()=>{
 const s=openStore(':memory:');let calls=0;
 try{
  s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
  const agent=new CentralAgent(s,{async generate(){calls++;if(calls===2)s.agent.configure(false,1);return {content:{role:'model',parts:calls===1?[{functionCall:{name:'remember',args:{text:'Dato de prueba'}}}]:[{text:'Listo'}]},inputTokens:1,outputTokens:1};}});
  const result=await agent.send({text:'Guarda un recuerdo',idempotencyKey:'pause'},'web');
  assert.equal(result.agent?.status,'failed');assert.equal(result.agent?.actions[0].status,'cancelled');
  assert.throws(()=>agent.decide(result.agent!.actions[0].id,true));assert.equal(s.listMemories().length,0);
 }finally{s.close();}
});
