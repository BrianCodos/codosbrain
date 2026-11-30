import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
test('tarjetas: persiste solo metadatos, referencias propias y vínculo de suscripción',()=>{
 const store=openStore(':memory:');try{
  const f=store.finance;
  const input={name:'Compras',bank:'Nu',network:'mastercard',type:'credit',last4:'1234',accountId:'',closingDay:'10',paymentDay:'25',idempotencyKey:'card'};
  const card=f.write('cards',input);assert.equal(card.last4,'1234');assert.equal(f.write('cards',input).id,card.id);
  assert.throws(()=>f.write('cards',{...input,last4:'1234567890123456',idempotencyKey:'full'}));
  assert.throws(()=>f.write('cards',{...input,cvv:'123',idempotencyKey:'secret'}));
  assert.throws(()=>f.write('cards',{...input,accountId:'other',idempotencyKey:'foreign'}));
  const sub={name:'Servicio',amount:'10000',currency:'COP',cycle:'monthly',renewal:'2026-12-01',notes:'',cardId:card.id,idempotencyKey:'sub'};
  assert.equal(f.write('subscriptions',sub).cardId,card.id);
  const imported={...sub,name:'Otro servicio',sourceFile:'servicios.txt',sourceHash:'a'.repeat(64),idempotencyKey:'import'};
  assert.equal(f.write('subscriptions',imported).source,'Archivo: servicios.txt');
  assert.throws(()=>f.write('subscriptions',{...imported,idempotencyKey:'duplicate'}),/ya fue registrado/);
  assert.throws(()=>f.write('subscriptions',{...sub,cardId:'other',idempotencyKey:'bad-sub'}));
  assert.equal(f.state().cards.length,1);assert.equal(f.state().movements.length,0);
 }finally{store.close();}
});
