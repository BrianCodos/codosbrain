import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {billingEvents} from '../shared/billing.ts';

test('facturas y suscripciones proyectan un vencimiento único y conservan el día al pagar',()=>{
 const s=openStore(':memory:');try{
  const body={name:'Internet',recordType:'bill',amount:'119900.50',currency:'COP',cycle:'monthly',renewal:'2027-01-31',notes:'Contrato',idempotencyKey:'bill'};
  const bill=s.finance.write('subscriptions',body);
  assert.equal(bill.recordType,'bill');
  const projected=billingEvents(s.finance.state().subscriptions);
  assert.equal(projected.length,1);assert.equal(projected[0].start,'2027-01-31');assert.equal(projected[0].managedBy,'subscriptions');assert.equal(projected[0].amountMinor,'11990050');
  const paid=s.finance.write('subscription-paid',{id:bill.id,version:1,idempotencyKey:'paid'});
  assert.equal(paid.renewal,'2027-02-28');
  assert.equal(s.finance.write('subscription-paid',{id:bill.id,version:1,idempotencyKey:'paid'}).renewal,'2027-02-28');
  assert.equal(s.finance.write('subscription-paid',{id:bill.id,version:2,idempotencyKey:'paid2'}).renewal,'2027-03-31');
  assert.equal(s.finance.state().movements.length,0);
  assert.throws(()=>s.finance.write('subscription-paid',{id:bill.id,version:1,idempotencyKey:'stale'}));
  const single=s.finance.write('subscriptions',{...body,cycle:'once',idempotencyKey:'single'});
  s.finance.write('subscription-paid',{id:single.id,version:1,idempotencyKey:'single-paid'});
  assert.equal(billingEvents(s.finance.state().subscriptions).length,1);
  s.finance.write('subscription-archive',{id:bill.id,version:3,archived:true,idempotencyKey:'archive'});
  assert.equal(billingEvents(s.finance.state().subscriptions).length,0);
 }finally{s.close();}
});
