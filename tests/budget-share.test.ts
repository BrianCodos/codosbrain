import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';
import {createServer} from 'node:http';
import {createApp} from '../server/app.ts';
import {hashPassword} from '../server/access.ts';

test('enlace de presupuesto limitado, revocable y cancelado al archivar sin perder datos',()=>{
 const store=openStore(':memory:');try{
 const b=store.finance.write('budgets',{name:'Plan',limitCop:'1000',start:'2026-12-01',end:'2026-12-31',idempotencyKey:'b'});
 store.finance.write('categories',{name:'Hogar',budgetId:b.id,allocatedCop:'500',idempotencyKey:'c'});
 assert.deepEqual(store.finance.shareStatus(b.id),{path:null});
 const shared=store.finance.setShare(b.id,true);assert.match(shared.path!,/^\/s\/presupuestos\/[a-f0-9]{64}$/);
 const token=shared.path!.split('/').at(-1)!;
 const view=store.finance.fromShare(token)!;assert.equal(view.budget.name,'Plan');assert.equal(view.categories.length,1);assert.equal('accounts' in view,false);assert.equal('movements' in view,false);
 store.finance.setShare(b.id,false);assert.equal(store.finance.fromShare(token),undefined);
 const second=store.finance.setShare(b.id,true);assert.notEqual(shared.path,second.path);
 store.finance.write('archive',{id:b.id,version:1,archived:true,idempotencyKey:'archive'});
 assert.equal(store.finance.fromShare(second.path!.split('/').at(-1)!),undefined);
 store.finance.write('archive',{id:b.id,version:2,archived:false,idempotencyKey:'restore'});
 assert.deepEqual(store.finance.shareStatus(b.id),{path:null});assert.equal(store.finance.state().categories.length,1);
 }finally{store.close();}
});

test('presupuesto compartido: autorización HTTP, escape de contenido y revocación',async()=>{
 const store=openStore(':memory:'),server=createServer();await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+(server.address() as {port:number}).port,password='contraseña de prueba';
 server.on('request',createApp(store,{origin,access:{secure:false,passwordHash:await hashPassword(password)}}));
 const post=(path:string,body:unknown,headers:Record<string,string>={})=>fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 try{
  const b=store.finance.write('budgets',{name:'Plan <script>malo</script>',limitCop:'100',start:'2026-12-01',end:'2026-12-31',idempotencyKey:'b'}),manage='/api/budgets/'+b.id+'/share';
  assert.equal((await fetch(origin+manage)).status,401);
  const login=await post('/api/access/login',{password}),headers={Cookie:login.headers.get('set-cookie')!.split(';')[0],'X-CodosBrain-Token':(await login.json()).token};
  assert.equal((await post(manage,{enabled:true},{Cookie:headers.Cookie})).status,403);
  const {path}=await (await post(manage,{enabled:true},headers)).json();
  const publicPage=await fetch(origin+path);assert.equal(publicPage.status,200);const html=await publicPage.text();assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);assert.match(html,/Solo lectura/);assert.match(html,/Disponible/);assert.doesNotMatch(html,/<(?:button|input|form)\b/);assert.equal(publicPage.headers.get('cache-control'),'no-store');assert.equal((await post(path,{name:'Cambio'})).status,403);assert.match(publicPage.headers.get('content-security-policy')!,/default-src 'none'/);
  await post(manage,{enabled:false},headers);assert.equal((await fetch(origin+path)).status,404);
 }finally{await new Promise<void>(r=>server.close(()=>r()));store.close();}
});
