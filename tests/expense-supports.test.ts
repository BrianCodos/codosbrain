import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {AgentTools} from '../server/agent-tools.ts';
test('eliminar un gasto valida versión, conserva soportes y reintenta sin duplicar operaciones',()=>{
 const s=openStore(':memory:');try{
  const doc=s.documents.upload({name:'recibo.txt',mimeType:'text/plain',data:Buffer.from('Compra').toString('base64'),idempotencyKey:'doc'});
  const expense=s.finance.write('movements',{concept:'Compra',amountCop:'100',kind:'expense',category:'General',date:'2026-12-03',fileIds:[doc.id],idempotencyKey:'expense'});
  assert.throws(()=>s.finance.write('delete-expense',{id:expense.id,version:0,idempotencyKey:'stale'}),/cambió/);
  assert.equal(s.finance.state().movements.length,1);
  const body={id:expense.id,version:expense.version,idempotencyKey:'delete'};
  const result=s.finance.write('delete-expense',body);
  assert.equal(result.deleted,true);assert.equal(s.finance.state().movements.length,0);
  assert.deepEqual(s.finance.write('delete-expense',body),result);
  assert.throws(()=>s.finance.write('delete-expense',{...body,id:'otro'}));
  assert.equal(s.documents.get(doc.id).id,doc.id);
 }finally{s.close();}
});
test('chat web y Telegram vinculan el soporte y rechazan asociaciones sin contexto',()=>{
 for(const channel of ['web','telegram']){const s=openStore(':memory:');try{
  const doc=s.documents.upload({name:'soporte.txt',mimeType:'text/plain',data:Buffer.from('Compra').toString('base64'),idempotencyKey:'doc'});
  const turn=s.agent.begin(channel,'turn','Registra este gasto',[doc.id]),tools=new AgentTools(s);
  const action=tools.propose(turn.id,'record_movement',{concept:'Compra',amountCop:'100',kind:'expense',category:'General',date:'2026-12-03',accountId:'',budgetId:''});
  s.agent.finish(turn.id,'complete','Gasto',[]);tools.decide(action.id,true);
  assert.deepEqual(s.finance.state().movements[0].fileIds,[doc.id]);
  const next=s.agent.begin(channel,'next','Registra otro gasto');
  assert.throws(()=>tools.propose(next.id,'manage_record',{scope:'movements',operation:'create',ref:'',version:0,dataJson:JSON.stringify({concept:'Otro',amountCop:'100',kind:'expense',category:'General',date:'2026-12-03',fileIds:[doc.id]})}),/Adjunta|consulta/);
 }finally{s.close();}}
});
test('soportes persisten con el gasto, se validan por propietario y sobreviven edición',()=>{
 const s=openStore(':memory:');try{
  const doc=s.documents.upload({name:'recibo.txt',mimeType:'text/plain',data:Buffer.from('Compra').toString('base64'),idempotencyKey:'doc'});
  const body={concept:'Compra',amountCop:'100',kind:'expense',category:'General',date:'2026-12-03',fileIds:[doc.id],idempotencyKey:'expense'};
  const expense=s.finance.write('movements',body);
  assert.deepEqual(expense.fileIds,[doc.id]);
  assert.equal(s.finance.state().movements[0].receipts[0].fileName,'recibo.txt');
  assert.equal(s.finance.write('movements',body).id,expense.id);
  s.finance.write('edit-movement',{id:expense.id,version:1,concept:'Corregido',amountCop:'120',idempotencyKey:'edit'});
  assert.deepEqual(s.finance.state().movements[0].fileIds,[doc.id]);
  assert.throws(()=>s.finance.write('movements',{...body,fileIds:['ajeno'],idempotencyKey:'bad'}),/Archivo/);
  assert.equal(s.finance.state().movements.length,1);
  const linked=s.finance.write('expense-supports',{id:expense.id,version:2,fileIds:[doc.id],idempotencyKey:'link'});
  assert.equal(linked.version,3);
  assert.throws(()=>s.finance.write('expense-supports',{id:expense.id,version:2,fileIds:[],idempotencyKey:'stale'}),/cambió/);
  const legacy=s.addExpense({...body,idempotencyKey:'legacy'});
  assert.deepEqual(legacy.fileIds,[doc.id]);
 }finally{s.close();}
});
