import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {createApp} from '../server/app.ts';
import {createServer} from 'node:http';
import {hashPassword} from '../server/access.ts';
import {bogotaDay} from '../src/reminder-dates.ts';
test('factura protegida: un registro en calendario y avisos; pagar retira ambos sin gastos',async()=>{
 const store=openStore(':memory:'),server=createServer();await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+(server.address() as {port:number}).port;
 const password='contraseña de pruebas';server.on('request',createApp(store,{origin,access:{secure:false,passwordHash:await hashPassword(password)}}));
 const post=(path:string,body:unknown,headers:Record<string,string>={})=>fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 try{
  assert.equal((await fetch(origin+'/api/notifications')).status,401);
  const login=await post('/api/access/login',{password}),headers={Cookie:login.headers.get('set-cookie')!.split(';')[0],'X-CodosBrain-Token':(await login.json()).token};
  const bill=await (await post('/api/finance/subscriptions',{name:'Factura prueba',recordType:'bill',cycle:'once',amount:'100.50',currency:'USD',renewal:bogotaDay(),notes:'',idempotencyKey:'bill'},headers)).json();
  const read=async(path:string)=>(await fetch(origin+path,{headers})).json();
  assert.equal((await read('/api/reminders')).events[0].amountMinor,'10050');
  const notification=(await read('/api/notifications')).items[0];assert.equal(notification.title,'Factura prueba');
  assert.equal((await post('/api/notifications/state',{id:notification.id,action:'read'},{Cookie:headers.Cookie})).status,403);
  assert.equal((await post('/api/notifications/state',{id:notification.id,action:'read'},headers)).status,200);
  assert.equal((await read('/api/notifications')).items[0].read,true);
  await post('/api/finance/subscription-paid',{id:bill.id,version:bill.version,idempotencyKey:'paid'},headers);
  assert.equal((await read('/api/reminders')).events.length,0);assert.equal((await read('/api/notifications')).items.length,0);
  assert.equal(store.finance.state().movements.length,0);
 }finally{await new Promise<void>(r=>server.close(()=>r()));store.close();}
});
