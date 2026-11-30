import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('Pappy adapter: un reintento tras respuesta perdida conserva ID y una revisión rechazada permite corregir',async()=>{
 const window=new Window({url:'http://127.0.0.1:3030'});
 Object.defineProperty(globalThis,'sessionStorage',{value:window.sessionStorage,configurable:true});
 const originalFetch=globalThis.fetch;
 const bodies:any[]=[];let mode='lost';
 globalThis.fetch=(async(url:string,options:any)=>{
  if(url.endsWith('/session'))return new Response(JSON.stringify({token:'local'}));
  const body=JSON.parse(options.body);bodies.push(body);
  if(mode==='lost'){mode='ok';throw new Error('Respuesta perdida');}
  if(mode==='stale')return new Response(JSON.stringify({error:'El registro cambió'}),{status:400});
  return new Response(JSON.stringify(body.operations.map((o:any)=>({...o,id:o.path.split('/').at(-1),version:o.version+1,archived:false}))));
 }) as any;
 try {
  const {commit}=await import('../src/pappy/local-db.ts');
  const op=(id:string,version=0)=>({path:'children/c/reminders/'+id,action:'set' as const,version,data:{title:'Tarea',createdAt:id}});
  await assert.rejects(commit([op('first')]),/perdida/);
  await commit([op('retry')]);
  assert.deepEqual(bodies[0],bodies[1]);
  mode='stale';await assert.rejects(commit([op('existing',1)]),/cambió/);
  mode='ok';await commit([op('existing',2)]);
  assert.equal(bodies.at(-1).operations[0].version,2);
  const family=(a:string,b:string)=>[{path:'users/'+a,action:'set' as const,version:0,data:{uid:a,displayName:'Responsable'}},{path:'children/'+b,action:'set' as const,version:0,data:{name:'Perfil',parentIds:[a]}}];
  mode='lost';await assert.rejects(commit(family('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002')),/perdida/);
  await commit(family('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004'));
  assert.deepEqual(bodies.at(-2),bodies.at(-1));
 } finally {globalThis.fetch=originalFetch;await window.happyDOM.close();}
});
