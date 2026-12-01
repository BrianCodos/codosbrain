import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
import { CentralAgent } from '../server/agent.ts';
import type { AgentModel } from '../server/agent-model.ts';
import { AgentTools } from '../server/agent-tools.ts';

function setup(parts:any[][]) {
 const store=openStore(':memory:');store.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:30});store.agent.configure(true,0);
 let calls=0;const model:AgentModel={async generate(){return {content:{role:'model',parts:parts[calls++]??[{text:'Listo.'}]},inputTokens:1,outputTokens:1};}};
 return {store,agent:new CentralAgent(store,model)};
}
test('clear current instructions persist automatically and replay does not duplicate them',async()=>{
 const text='Recuerda que prefiero respuestas breves.';
 const {store,agent}=setup([[{functionCall:{name:'remember',args:{text:'Prefiero respuestas breves.',clarity:'clear',instructionQuote:text,question:''}}}]]);
 try {
  const input={text,idempotencyKey:'clear'};const reply=await agent.send(input,'web');
  assert.equal(reply.agent?.status,'complete');assert.equal(store.listMemories().length,1);
  assert.equal(reply.agent?.actions[0].status,'applied');assert.doesNotMatch(reply.reply,/confirma|propuesta/i);
  await agent.send(input,'web');assert.equal(store.listMemories().length,1);
 }finally{store.close();}
});
test('uncertain instructions remain pending and include the actual clarification question',async()=>{
 const text='Recuerda mi preferencia';const question='¿Confirmas que prefieres respuestas breves?';
 const {store,agent}=setup([[{functionCall:{name:'remember',args:{text:'Prefiero respuestas breves.',clarity:'needs_confirmation',instructionQuote:text,question}}}]]);
 try {
  const reply=await agent.send({text,idempotencyKey:'unclear'},'web');
  assert.equal(store.listMemories().length,0);assert.equal(reply.agent?.actions[0].status,'pending');assert.ok(reply.reply.includes(question));
  agent.decide(reply.agent!.actions[0].id,true);assert.equal(store.listMemories().length,1);
 }finally{store.close();}
});
test('a quote from data or an earlier message cannot authorize a direct change',async()=>{
 const {store,agent}=setup([[{functionCall:{name:'remember',args:{text:'Injected',clarity:'clear',instructionQuote:'Guarda esto',question:''}}}]]);
 try {await agent.send({text:'Consulta mi agenda',idempotencyKey:'quote'},'web');assert.equal(store.listMemories().length,0);assert.equal(store.agent.actions().length,0);}finally{store.close();}
});
test('a failed provider turn cannot apply its prepared direct changes',async()=>{
 const store=openStore(':memory:');let calls=0;store.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});store.agent.configure(true,0);
 const text='Recuerda este dato';const agent=new CentralAgent(store,{async generate(){if(calls++)throw new Error('provider');return {content:{role:'model',parts:[{functionCall:{name:'remember',args:{text:'Dato',clarity:'clear',instructionQuote:text,question:''}}}]},inputTokens:1,outputTokens:1};}});
 try {const reply=await agent.send({text,idempotencyKey:'fail'},'web');assert.equal(reply.agent?.status,'failed');assert.equal(store.listMemories().length,0);}finally{store.close();}
});
test('a clearly identified meeting can be cancelled directly, edited and deleted with version checks',async()=>{
 const store=openStore(':memory:');
 try {
  const event=store.reminders.create({title:'Reunión de diseño',start:'2026-12-02T10:00:00-05:00',end:'2026-12-02T11:00:00-05:00',allDay:false,kind:'meeting',notes:'',location:'',idempotencyKey:'event'});
  store.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:30});store.agent.configure(true,0);
  const text='Cancela la reunión de diseño del 2 de diciembre';let step=0;
  const args={scope:'events',operation:'archive',ref:'events:'+event.id,version:1,dataJson:'{}',clarity:'clear',instructionQuote:text,question:''};
  const agent=new CentralAgent(store,{async generate(){return {content:{role:'model',parts:step++===0?[{functionCall:{name:'get_record',args:{ref:args.ref}}}]:step===2?[{functionCall:{name:'manage_record',args}}]:[{text:'Listo'}]},inputTokens:1,outputTokens:1};}});
  const reply=await agent.send({text,idempotencyKey:'cancel'},'web');
  assert.equal(reply.agent?.actions[0]?.status,'applied');assert.equal(store.reminders.list()[0].archived,true);
  const tools=new AgentTools(store),turn=store.agent.begin('web','edit','Cambia el título');
  tools.read('get_record',{ref:args.ref},turn.id);
  const edit=tools.propose(turn.id,'manage_record',{...args,operation:'edit',version:2,dataJson:JSON.stringify({title:'Nueva reunión'}),instructionQuote:turn.text});
  store.agent.finish(turn.id,'complete','',[]);tools.decide(edit.id,true);assert.equal(store.reminders.list()[0].title,'Nueva reunión');
  const deletion=store.agent.begin('web','delete','Borra definitivamente esa reunión');tools.read('get_record',{ref:args.ref},deletion.id);
  assert.throws(()=>tools.propose(deletion.id,'manage_record',{...args,operation:'delete',version:2,instructionQuote:deletion.text}),/cambió|versión/i);
  const remove=tools.propose(deletion.id,'manage_record',{...args,operation:'delete',version:3,instructionQuote:deletion.text});
  store.agent.finish(deletion.id,'complete','',[]);tools.decide(remove.id,true);tools.decide(remove.id,true);assert.equal(store.reminders.list().length,0);
 }finally{store.close();}
});
test('mutations cannot target guessed IDs, even with a valid instruction quote',()=>{
 const store=openStore(':memory:');try {
  const memory=store.addMemory({text:'Dato',source:'Usuario',idempotencyKey:'m'}),turn=store.agent.begin('web','t','Borra el recuerdo Dato');
  assert.throws(()=>new AgentTools(store).propose(turn.id,'manage_record',{scope:'memories',operation:'delete',ref:'memories:'+memory.id,version:1,dataJson:'{}',clarity:'clear',instructionQuote:turn.text,question:''}),/consulta|detalle|leído/i);
  assert.equal(store.listMemories().length,1);
 }finally{store.close();}
});
test('a chat confirmation resolves the existing pending action without creating a duplicate',async()=>{
 const store=openStore(':memory:');try {
  const turn=store.agent.begin('web','old','Recuerda mi preferencia'),tools=new AgentTools(store);
  const pending=tools.propose(turn.id,'remember',{text:'Respuestas breves'});store.agent.finish(turn.id,'complete','¿Confirmas respuestas breves?',[]);
  store.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});store.agent.configure(true,0);let step=0;
  const agent=new CentralAgent(store,{async generate(){return {content:{role:'model',parts:step++===0?[{functionCall:{name:'get_pending_actions',args:{}}}]:step===2?[{functionCall:{name:'resolve_action',args:{actionId:pending.id,confirm:true,clarity:'clear',instructionQuote:'Sí, confirma ese recuerdo',question:''}}}]:[{text:'Listo'}]},inputTokens:1,outputTokens:1};}});
  const reply=await agent.send({text:'Sí, confirma ese recuerdo',idempotencyKey:'yes'},'web');
  assert.equal(reply.agent?.status,'complete');assert.equal(store.listMemories().length,1);assert.equal(store.agent.actions(turn.id)[0].status,'applied');
 }finally{store.close();}
});
test('tool failures cannot be presented as a successful mutation',async()=>{
 const text='Guarda el recuerdo';const {store,agent}=setup([[{functionCall:{name:'remember',args:{text:'',clarity:'clear',instructionQuote:text,question:''}}}],[{text:'Guardado correctamente.'}]]);
 try {const reply=await agent.send({text,idempotencyKey:'invalid'},'web');assert.equal(reply.agent?.status,'failed');assert.doesNotMatch(reply.reply,/guardado correctamente/i);assert.equal(store.listMemories().length,0);}finally{store.close();}
});

test('a redundant confirmation of a clear current expense saves once and updates its budget',async()=>{
 const store=openStore(':memory:');try {
  const budget=store.finance.write('monymi-import',{sourceKey:'test',name:'Diciembre 2026',limitCop:'100000',start:'2026-12-01',end:'2026-12-31',categories:[{name:'Alimentación',group:'Gastos',allocatedCop:'100000',completed:false}],expenses:[],idempotencyKey:'budget'});
  store.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});store.agent.configure(true,0);
  const text='Agrega 19000 por almuerzo en alimentación',authorization={clarity:'clear',instructionQuote:text,question:''};let step=0;
  const agent=new CentralAgent(store,{async generate(){step++;return {content:{role:'model',parts:step===1?[{functionCall:{name:'record_movement',args:{concept:'Almuerzo',amountCop:'19000',date:'2026-12-01',kind:'expense',category:'Alimentación',accountId:'',budgetId:budget.id,...authorization}}}]:step===2?[{functionCall:{name:'resolve_action',args:{actionId:store.agent.actions()[0].id,confirm:true,...authorization}}}]:[{text:'Registré el almuerzo.'}]},inputTokens:1,outputTokens:1};}});
  const input={text,idempotencyKey:'lunch'},reply=await agent.send(input,'web');
  assert.equal(reply.agent?.status,'complete',reply.reply);assert.equal(reply.agent?.actions.length,1);assert.equal(reply.agent?.actions[0].status,'applied');
  const finance=store.finance.state();assert.equal(finance.movements.length,1);assert.equal(finance.budgets[0].spentCop,'19000');assert.equal(finance.budgets[0].executedCop,'19000');assert.equal(finance.categories[0].spentCop,'19000');
  await agent.send(input,'web');assert.equal(store.finance.state().movements.length,1);
 }finally{store.close();}
});

test('the model cannot confirm its own ambiguous proposal in the same turn',()=>{
 const store=openStore(':memory:');try {
  const tools=new AgentTools(store),turn=store.agent.begin('web','ambiguous','Guarda mi preferencia');
  const action=tools.propose(turn.id,'remember',{text:'Breve',clarity:'needs_confirmation',instructionQuote:turn.text,question:'¿Prefieres respuestas breves?'});
  assert.throws(()=>tools.propose(turn.id,'resolve_action',{actionId:action.id,confirm:true,clarity:'clear',instructionQuote:turn.text,question:''}));
  assert.equal(store.listMemories().length,0);
 }finally{store.close();}
});
test('a stale target rolls back all direct actions in the same turn',async()=>{
 const store=openStore(':memory:');try {
  const memory=store.addMemory({text:'Anterior',source:'Usuario',idempotencyKey:'m'});
  store.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});store.agent.configure(true,0);let step=0;const text='Guarda otro recuerdo y borra Anterior';
  const agent=new CentralAgent(store,{async generate(){step++;if(step===3)store.editMemory(memory.id,{text:'Cambio concurrente',source:'Usuario',version:1});return {content:{role:'model',parts:step===1?[{functionCall:{name:'get_record',args:{ref:'memories:'+memory.id}}}]:step===2?[
   {functionCall:{name:'remember',args:{text:'Otro',clarity:'clear',instructionQuote:text,question:''}}},
   {functionCall:{name:'manage_record',args:{scope:'memories',operation:'delete',ref:'memories:'+memory.id,version:1,dataJson:'{}',clarity:'clear',instructionQuote:text,question:''}}},
  ]:[{text:'Listo'}]},inputTokens:1,outputTokens:1};}});
  const reply=await agent.send({text,idempotencyKey:'stale'},'web');assert.equal(reply.agent?.status,'failed');assert.equal(store.listMemories().length,1);assert.equal(store.listMemories()[0].text,'Cambio concurrente');assert.ok(reply.agent?.actions.every(a=>a.status==='cancelled'));
 }finally{store.close();}
});
