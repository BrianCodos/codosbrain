import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
import { AgentTools } from '../server/agent-tools.ts';

test('agent manages finance records through domain validation and refuses orphaning linked records',()=>{
 const store=openStore(':memory:');let n=0;
 const change=(scope:string,operation:string,data:any={},id='',version=0)=>{
  const tools=new AgentTools(store),turn=store.agent.begin('web','turn'+n++,'Gestiona este registro local');const ref=id?scope+':'+id:'';
  if(ref)tools.read('get_record',{ref},turn.id);
  const action=tools.propose(turn.id,'manage_record',{scope,operation,ref,version,dataJson:JSON.stringify(data),clarity:'clear',instructionQuote:turn.text,question:''});
  store.agent.finish(turn.id,'complete','',[]);return tools.decide(action.id,true).result;
 };
 try {
  let account=change('accounts','create',{name:'Cuenta',type:'bank_account',initialCop:'100000',budgetCop:'0'});
  account=change('accounts','edit',{name:'Cuenta principal'},account.id,account.version);assert.equal(account.name,'Cuenta principal');
  const income=change('movements','create',{concept:'Ingreso',amountCop:'1000',date:'2026-12-01',kind:'income',category:'Otros',accountId:account.id});
  const revised=change('movements','edit',{amountCop:'2000'},income.id,income.version);
  assert.equal(store.finance.state().accounts[0].balanceCop,'102000');
  assert.throws(()=>change('accounts','delete',{},account.id,account.version),/vinculad/i);
  change('movements','delete',{},revised.id,revised.version);assert.equal(store.finance.state().accounts[0].balanceCop,'100000');
  const budget=change('budgets','create',{name:'Diciembre',start:'2026-12-01',end:'2026-12-31',limitCop:'10000'});
  const category=change('categories','create',{budgetId:budget.id,name:'Comida',allocatedCop:'5000',group:''});
  const group=change('groups','create',{budgetId:budget.id,name:'Hogar'});
  const otherBudget=change('budgets','create',{name:'Otro',start:'2026-12-01',end:'2026-12-31',limitCop:'10000'});
  change('groups','create',{budgetId:otherBudget.id,name:'Hogar'});
  assert.throws(()=>change('groups','edit',{budgetId:otherBudget.id,name:'Alterado'},group.id,group.version),/presupuesto/i);
  change('groups','delete',{},group.id,group.version);
  assert.throws(()=>change('budgets','delete',{},budget.id,budget.version),/vinculad/i);
  change('categories','delete',{},category.id,category.version);change('budgets','delete',{},budget.id,budget.version);
  const card=change('cards','create',{name:'Visa',bank:'Banco',network:'visa',type:'debit',last4:'1234',accountId:account.id});
  const sub=change('subscriptions','create',{name:'Servicio',amount:'12.50',currency:'USD',cycle:'monthly',renewal:'2026-12-05',cardId:card.id,notes:''});
  assert.throws(()=>change('cards','delete',{},card.id,card.version),/vinculad/i);
  const edited=change('subscriptions','edit',{name:'Servicio nuevo'},sub.id,sub.version);assert.equal(edited.amountMinor,'1250');
  change('subscriptions','delete',{},sub.id,edited.version);change('cards','delete',{},card.id,card.version);
  const debt=change('debts','create',{creditor:'Banco',concept:'Crédito',principalCop:'10000',date:'2026-12-01'});
  const payment=change('payments','create',{debtId:debt.id,amountCop:'1000',date:'2026-12-01',accountId:account.id});
  assert.equal(store.finance.state().accounts[0].balanceCop,'99000');
  assert.throws(()=>change('movements','delete',{},payment.movementId,1),/abono/i);
  const revisedPayment=change('payments','edit',{amountCop:'2000'},payment.id,payment.version);
  assert.equal(store.finance.state().accounts[0].balanceCop,'98000');
  change('payments','delete',{},payment.id,revisedPayment.version);assert.equal(store.finance.state().accounts[0].balanceCop,'100000');
  change('debts','delete',{},debt.id,debt.version);change('accounts','delete',{},account.id,account.version);
  assert.equal(store.finance.state().accounts.length,0);
  store.finance.write('investment-snapshot',{sourceKey:'test-snapshot',date:'2026-12-01',reportedTotalMinor:'1000',positions:[{symbol:'TEST',name:'Original',quantity:'0.5',totalValueMinor:'1000',displayedPnlMinor:'0',displayedPnlPercent:'0'}],idempotencyKey:'snapshot'});
  const position=store.finance.state().investments[0];
  const corrected=change('investments','edit',{name:'Corregida',quantity:'0.75',valueMinor:'2000'},position.id,position.version);
  assert.equal(corrected.originalPosition.quantity,'0.5');assert.equal(corrected.name,'Corregida');assert.equal(corrected.costMinor,null);
  assert.equal(store.finance.state().investmentTotals.find(r=>r.id==='USD')!.valueMinor,'1500');
 }finally{store.close();}
});
