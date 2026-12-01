import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
import { AgentTools } from '../server/agent-tools.ts';

test('agent searches real records and creates a reviewable movement without changing balances until confirmation',()=>{
 const s=openStore(':memory:');try{
  const account=s.finance.write('accounts',{name:'Cuenta de prueba',initialCop:'100000',budgetCop:'0',type:'bank_account',idempotencyKey:'account'});
  const tools=new AgentTools(s),turn=s.agent.begin('web','t1','Registrar transporte');
  const found=tools.read('search_records',{scope:'accounts',query:'prueba'}) as any;
  assert.equal(found.records.length,1);assert.ok(found.records[0].ref);
  assert.throws(()=>tools.read('get_record',{ref:'credentials:secret'}));
  assert.equal((tools.read('search_records',{scope:'events',query:''}) as any).records.length,0);
  const input={concept:'Transporte',amountCop:'5000',kind:'expense',date:'2026-11-30',category:'Transporte',accountId:account.id,budgetId:''};
  const proposed=tools.propose(turn.id,'record_movement',input);
  assert.equal(s.finance.state().movements.length,0);
  assert.throws(()=>tools.propose(turn.id,'record_movement',{...input,amountCop:'NaN'}));
  assert.throws(()=>tools.propose(turn.id,'record_movement',{...input,accountId:'foreign'}));
  s.agent.finish(turn.id,'complete','Revisa el movimiento',[]);
  const applied=tools.decide(proposed.id,true);
  assert.equal(applied.status,'applied');assert.equal(s.finance.state().accounts[0].balanceCop,'95000');
  tools.decide(proposed.id,true);assert.equal(s.finance.state().movements.length,1);
  assert.match(s.finance.state().movements[0].source,/Agente/);
  assert.throws(()=>tools.propose(turn.id,'delete_everything',{}));
 }finally{s.close();}
});

test('event and subscription proposals validate dates and references; secrets and binary files are not searchable',()=>{
 const s=openStore(':memory:');try{
  const tools=new AgentTools(s),turn=s.agent.begin('web','events','Crear evento y suscripción');
  s.connectors.configure({apiKey:'synthetic-private-key',paidProject:true,dailyLimit:10});
  const event=tools.propose(turn.id,'create_event',{title:'Reunión',start:'2026-12-01T10:00:00-05:00',end:'2026-12-01T11:00:00-05:00',allDay:false,kind:'meeting',location:'Oficina',notes:''});
  const sub=tools.propose(turn.id,'create_subscription',{name:'Servicio',amount:'12.50',currency:'USD',cycle:'monthly',renewal:'2026-12-10',cardId:'',notes:''});
  assert.equal(s.reminders.list().length,0);assert.equal(s.finance.state().subscriptions.length,0);
  assert.throws(()=>tools.propose(turn.id,'create_subscription',{...sub.input,cardId:'nonexistent'}));
  const all=JSON.stringify(tools.read('search_records',{scope:'all',query:''}));assert.ok(!all.includes('synthetic-private-key'));assert.ok(!all.includes('apiKey'));
  s.agent.finish(turn.id,'complete','Revisa',[]);tools.decide(event.id,true);tools.decide(sub.id,true);
  assert.equal(s.reminders.list()[0].start,'2026-12-01T15:00:00.000Z');assert.equal(s.finance.state().subscriptions[0].amountMinor,'1250');
 }finally{s.close();}
});

test('edited memory summaries prevail and action audit failure rolls back the actual finance mutation',()=>{
 const s=openStore(':memory:');try{
  s.sendCommand({text:'Prefiero la mañana.',idempotencyKey:'memory'});const doc=s.chatMemory.list()[0];s.chatMemory.edit(doc.id,{summary:'Prefiero la tarde.',version:doc.version});
  const tools=new AgentTools(s);assert.equal(tools.read('search_records',{scope:'chat_memories',query:'mañana'}).total,0);
  assert.equal(tools.read('search_records',{scope:'chat_memories',query:'tarde'}).total,1);
  const turn=s.agent.begin('web','rollback','Registro');const action=s.agent.propose(turn.id,'record_movement',{});
  assert.throws(()=>s.agent.decide(action.id,true,()=>{s.finance.write('movements',{concept:'Prueba',amountCop:'100',kind:'expense',category:'Otros',date:'2026-11-30',idempotencyKey:'transaction'});throw new Error('audit failed');}));
  assert.equal(s.finance.state().movements.length,0);
 }finally{s.close();}
});
