import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {CentralAgent} from '../server/agent.ts';
import {AgentTools} from '../server/agent-tools.ts';

const call=(name:string,args:object)=>({functionCall:{name,args}});
const auth=(text:string)=>({clarity:'clear',instructionQuote:text,question:''});
function setup(){const store=openStore(':memory:');store.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:30});store.agent.configure(true,0);return store;}

test('a category and invoice expense can be prepared together and committed atomically once',async()=>{
 const s=setup();try{
  const budget=s.finance.write('budgets',{name:'Arreglo apartamento',start:'2026-12-01',end:'2026-12-31',limitCop:'1000000',idempotencyKey:'budget'});
  const file=s.documents.upload({name:'factura.txt',mimeType:'text/plain',data:Buffer.from('Factura F-123. Pagada. Fecha 2026-12-02. Pintura. Total COP 120000.').toString('base64'),idempotencyKey:'invoice'});
  const text='Registra la factura pagada en Arreglo apartamento. Crea Pintura con asignación 0 si falta.';let step=0;
  const agent=new CentralAgent(s,{async generate(){assert.equal(s.finance.state().movements.length,0);assert.equal(s.finance.state().categories.length,0);const parts=[
   [call('get_budget_context',{budgetId:budget.id,query:''})],
   [call('manage_record',{scope:'categories',operation:'create',ref:'',version:0,dataJson:JSON.stringify({budgetId:budget.id,name:'Pintura',allocatedCop:'0',group:''}),...auth(text)})],
   [call('record_movement',{budgetId:budget.id,concept:'Pintura · F-123',category:'Pintura',amountCop:'120000',date:'2026-12-02',kind:'expense',accountId:'',...auth(text)})],
   [{text:'Registré la factura en Arreglo apartamento.'}],
  ][step++]??[{text:'Final'}];return {content:{role:'model' as const,parts},inputTokens:1,outputTokens:1};}});
  const input={text,attachmentIds:[file.id],idempotencyKey:'invoice-turn'},result=await agent.send(input,'web');
  assert.equal(result.agent?.status,'complete',result.reply);assert.equal(s.finance.state().categories.length,1);assert.equal(s.finance.state().movements.length,1);assert.equal(s.finance.state().budgets[0].spentCop,'120000');
  await agent.send(input,'web');assert.equal(s.finance.state().movements.length,1);
 }finally{s.close();}
});

test('asking a concrete question ends the turn without applying any prepared changes',async()=>{
 const s=setup();try{
  const text='Guarda la información de esta factura';let step=0;
  const agent=new CentralAgent(s,{async generate(){return {content:{role:'model' as const,parts:step++===0?[call('remember',{text:'Dato preparado',...auth(text)})]:[call('ask_clarification',{question:'¿La factura ya está pagada o quieres registrarla como un pago pendiente?'})]},inputTokens:1,outputTokens:1};}});
  const result=await agent.send({text,idempotencyKey:'question'},'web');
  assert.equal(result.agent?.status,'complete');assert.equal(step,2);assert.match(result.reply,/ya está pagada/);assert.equal(s.listMemories().length,0);assert.ok(result.agent?.actions.every(a=>a.status==='cancelled'));
 }finally{s.close();}
});

test('an attachment without an instruction asks its purpose without calling AI or creating records',async()=>{
 const s=openStore(':memory:');try{
  const doc=s.documents.upload({name:'factura.txt',mimeType:'text/plain',data:Buffer.from('Factura de prueba').toString('base64'),idempotencyKey:'file'});
  const agent=new CentralAgent(s,{async generate(){throw Error('No AI needed');}});
  const result=await agent.send({text:'Archivo adjunto.',attachmentIds:[doc.id],idempotencyKey:'purpose'},'web');
  assert.equal(result.agent?.status,'complete');assert.match(result.reply,/¿Qué quieres hacer/);assert.equal(s.documents.list().length,0);assert.equal(s.notes.list().length,0);assert.equal(result.attachments?.[0].id,doc.id);
 }finally{s.close();}
});

test('mixed clear and uncertain actions cannot save half of the requested work',async()=>{
 const s=setup();try{
  const text='Guarda estos datos';let step=0;const agent=new CentralAgent(s,{async generate(){return {content:{role:'model' as const,parts:step++===0?[
   call('remember',{text:'Dato conocido',...auth(text)}),call('remember',{text:'Dato dudoso',...auth(text),clarity:'needs_confirmation',question:'¿El dato dudoso corresponde a este proyecto?'}),
  ]:[{text:'¿Corresponde a este proyecto?'}]},inputTokens:1,outputTokens:1};}});
  const result=await agent.send({text,idempotencyKey:'mixed'},'web');assert.equal(s.listMemories().length,0);assert.match(result.reply,/dato dudoso/);assert.ok(result.agent?.actions.every(a=>a.status==='cancelled'));
 }finally{s.close();}
});

test('a follow-up can read the original attachment after clarification without reuploading',async()=>{
 const s=setup();try{
  const file=s.documents.upload({name:'factura.txt',mimeType:'text/plain',data:Buffer.from('FACTURA PRUEBA: Pintura, total COP 120000.').toString('base64'),idempotencyKey:'resume-file'});
  let calls=0;const agent=new CentralAgent(s,{async generate(input){calls++;if(calls===1){assert.ok(input.contents.some(c=>c.parts.some(p=>p.text?.includes(file.id))));return {content:{role:'model' as const,parts:[call('read_document',{fileId:file.id})]},inputTokens:1,outputTokens:1};}assert.ok(input.contents.at(-1)?.parts.some(p=>p.text?.includes('FACTURA PRUEBA')));return {content:{role:'model' as const,parts:[{text:'La factura es de pintura por 120000 COP.'}]},inputTokens:1,outputTokens:1};}});
  await agent.send({text:'Archivo adjunto.',attachmentIds:[file.id],idempotencyKey:'file-purpose'},'web');
  const result=await agent.send({text:'Dime de qué es y cuál es el total',idempotencyKey:'followup'},'web');assert.equal(calls,2);assert.equal(result.agent?.status,'complete');assert.match(result.reply,/pintura/);assert.equal(s.finance.state().movements.length,0);
 }finally{s.close();}
});

test('new budgets can be linked to categories and expenses without inventing IDs or saving early',()=>{
 const s=setup();try{
  const tools=new AgentTools(s),text='Crea el presupuesto de diciembre con 1000000, categoría Pintura sin asignación y gasto de 120000 del día 2';const turn=s.agent.begin('web','new-budget',text);
  const base={operation:'create',ref:'',version:0,...auth(text)};
  const budget=tools.propose(turn.id,'manage_record',{...base,scope:'budgets',dataJson:JSON.stringify({name:'Arreglo apartamento',start:'2026-12-01',end:'2026-12-31',limitCop:'1000000'})});
  const reference='$action:'+budget.id;
  tools.propose(turn.id,'manage_record',{...base,scope:'categories',dataJson:JSON.stringify({budgetId:reference,name:'Pintura',allocatedCop:'0',group:''})});
  tools.propose(turn.id,'record_movement',{budgetId:reference,concept:'Pintura',category:'Pintura',amountCop:'120000',date:'2026-12-02',kind:'expense',accountId:'',...auth(text)});
  assert.equal(s.finance.state().budgets.length,0);s.agent.atomic(()=>tools.applyClear(turn.id));
  const state=s.finance.state();assert.equal(state.budgets.length,1);assert.equal(state.categories[0].budgetId,state.budgets[0].id);assert.equal(state.movements[0].budgetId,state.budgets[0].id);
  const other=s.agent.begin('web','other','Registra otro gasto');assert.throws(()=>tools.propose(other.id,'record_movement',{budgetId:reference,concept:'Pintura',category:'Pintura',amountCop:'1',date:'2026-12-02',kind:'expense',accountId:'',...auth(other.text)}),/referencia|turno/i);
 }finally{s.close();}
});

test('resume los gastos guardados con el saldo real de la categoría', async()=>{
 const s=setup();try{
  const budget=s.finance.write('budgets',{name:'Diciembre 2026',start:'2026-12-01',end:'2026-12-31',limitCop:'500000',idempotencyKey:'budget-summary'});
  s.finance.write('categories',{budgetId:budget.id,name:'Alimentación',allocatedCop:'100000',idempotencyKey:'category-summary'});
  s.finance.write('movements',{budgetId:budget.id,category:'Alimentación',concept:'Compra anterior',amountCop:'80000',date:'2026-12-01',kind:'expense',idempotencyKey:'previous'});
  for (const method of ['record_movement','manage_record']) {
   const text='Registra almuerzo por 25000'; let step=0;
   const data={budgetId:budget.id,category:'Alimentación',concept:'Almuerzo',amountCop:'25000',date:'2026-12-02',kind:'expense',accountId:''};
   const args=method==='record_movement'?{...data,...auth(text)}:{scope:'movements',operation:'create',ref:'',version:0,dataJson:JSON.stringify(data),...auth(text)};
   const agent=new CentralAgent(s,{async generate(){return {content:{role:'model' as const,parts:step++===0?[call(method,args)]:[{text:'Listo.'}]},inputTokens:1,outputTokens:1};}});
   const result=await agent.send({text,idempotencyKey:'summary-'+method},'web');
   assert.equal(result.reply,`Agregado:\nPresupuesto: Diciembre 2026\nCategoría: Alimentación\nGasto: Almuerzo\nValor: 25.000 COP\nSaldo: ${method==='record_movement'?'-5.000':'-30.000'} COP`);
  }
 }finally{s.close();}
});
