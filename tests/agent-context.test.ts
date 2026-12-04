import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
import { CentralAgent } from '../server/agent.ts';
import { AgentTools } from '../server/agent-tools.ts';

test('budget context resolves imported groups and categories without guessing an account',()=>{
 const s=openStore(':memory:');try{
  const b=s.finance.write('monymi-import',{sourceKey:'demo',name:'Diciembre 2026',limitCop:'100000',start:'2026-12-01',end:'2026-12-31',categories:[{name:'Brian gastos',group:'Brian',allocatedCop:'50000',completed:false}],expenses:[],idempotencyKey:'b'});
  const tools=new AgentTools(s),context=tools.read('get_budget_context',{budgetId:b.id,query:'Brian',offset:0});
  assert.equal(context.categories[0].name,'Brian gastos');assert.equal(context.groups[0].name,'Brian');assert.equal(context.accounts.total,0);
  const found=tools.read('search_records',{scope:'categories',query:'Diciembre Brian'});assert.equal(found.total,1);assert.equal(found.records[0].data.budgetName,'Diciembre 2026');
 }finally{s.close();}
});
test('finance focus persists without API calls and can return to global context',async()=>{
 const s=openStore(':memory:');let calls=0;try{
  const agent=new CentralAgent(s,{async generate(input){calls++;assert.match(input.system,/Enfoque actual: finanzas/);assert.match(input.system,/get_budget_context/);assert.match(input.system,/cuenta.*opcional/i);return {content:{role:'model',parts:[{text:'Consulta resuelta'}]},inputTokens:1,outputTokens:1};}});
  const reply=await agent.send({text:'/finanzas',idempotencyKey:'focus'},'web');assert.match(reply.reply,/finanzas/i);assert.equal(calls,0);
  s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:30});s.agent.configure(true,0);
  await agent.send({text:'Analiza mis gastos y mi agenda',idempotencyKey:'q'},'web');assert.equal(calls,1);
  assert.equal(agent.status().focus,'finanzas');
  await agent.send({text:'/todo',idempotencyKey:'all'},'web');assert.equal(agent.status().focus,'todo');
 }finally{s.close();}
});
test('the central agent can finish a useful consultation beyond five model rounds',async()=>{
 const s=openStore(':memory:');let calls=0;try{
  s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:30});s.agent.configure(true,0);
  const agent=new CentralAgent(s,{async generate(){calls++;return {content:{role:'model',parts:calls<=6?[{functionCall:{name:'search_records',args:{scope:'memories',query:'dato'+calls}}}]:[{text:'Analicé los registros consultados.'}]},inputTokens:1,outputTokens:1};}});
  const reply=await agent.send({text:'Analiza mi información',idempotencyKey:'long'},'web');assert.equal(reply.agent?.status,'complete');assert.equal(calls,7);
 }finally{s.close();}
});
test('financial analysis totals the full ledger exactly, even beyond one search page',()=>{
 const s=openStore(':memory:');try{
  for(let i=0;i<15;i++)s.finance.write('movements',{concept:'Café',amountCop:'9007199254740993',category:'Brian gastos',date:'2026-12-01',kind:'expense',idempotencyKey:'m'+i});
  const result=new AgentTools(s).read('analyze_finances',{start:'2026-12-01',end:'2026-12-31',budgetId:'',accountId:'',category:'Brian gastos'});
  assert.equal(result.count,15);assert.equal(result.expenseCop,(9007199254740993n*15n).toString());assert.equal(result.currency,'COP');
 }finally{s.close();}
});
test('record details can be paged to retrieve full incorporated email text',()=>{
 const s=openStore(':memory:');try{
  const text='x'.repeat(18000)+'FIN DEL CORREO';s.information.enqueue([{account:'example@test.invalid',id:'mail',threadId:'t',subject:'Nota',from:'example@test.invalid',receivedAt:'2026-12-01',text,attachments:false,truncated:false}]);
  const tools=new AgentTools(s),ref='information:'+s.information.list()[0].key;let offset=0,content='';
  do{const page=tools.read('get_record',{ref,offset});content+=page.content;offset=page.nextOffset;}while(offset!==null);
  assert.equal(JSON.parse(content).text,text);
 }finally{s.close();}
});

test('enfoque limita el contexto y la búsqueda global sin consultar otras fuentes; quitarlo restaura global',()=>{
 const s=openStore(':memory:');try{
  const tools=new AgentTools(s);let financeReads=0;const state=s.finance.state;s.finance.state=()=>{financeReads++;return state();};
  const context=tools.read('get_app_context',{},undefined,'violeta');assert.deepEqual(Object.keys(context.counts),['violeta']);assert.equal(financeReads,0);
  const found=tools.read('search_records',{scope:'all',query:''},undefined,'violeta');assert.equal(found.total,0);assert.equal(financeReads,0);
  assert.throws(()=>tools.read('search_records',{scope:'accounts',query:''},undefined,'violeta'),/enfoque/);
  tools.read('get_app_context',{},undefined,'todo');assert.ok(financeReads>0);
  s.agent.setCommand('familia','violeta');assert.equal(s.agent.commands().familia,'violeta');assert.throws(()=>s.agent.setCommand('finanzas','violeta'),/reservado/);
  s.agent.setCommand('familia',null);assert.equal(s.agent.commands().familia,undefined);
 }finally{s.close();}
});

test('enfoque salud no recupera el detalle de eventos no médicos conocidos de otro enfoque',()=>{
 const s=openStore(':memory:');try{
  const event=s.reminders.create({title:'Reunión',start:'2026-12-03T10:00:00-05:00',end:'2026-12-03T11:00:00-05:00',allDay:false,kind:'meeting',notes:'',location:'',idempotencyKey:'meeting'});
  const tools=new AgentTools(s);
  assert.throws(()=>tools.read('get_record',{ref:'events:'+event.id},undefined,'salud'),/enfoque/);
  assert.equal(tools.read('get_record',{ref:'events:'+event.id},undefined,'todo').title,'Reunión');
 }finally{s.close();}
});
