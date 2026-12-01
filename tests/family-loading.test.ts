import test from 'node:test';
import assert from 'node:assert/strict';
import {getInitialLoadCount,onSnapshot,collection,db} from '../src/pappy/local-db.ts';
test('las colecciones familiares distinguen carga inicial de lista vacía y liberan al cancelar',async()=>{
 const original=globalThis.fetch;let finish:(r:Response)=>void=()=>{};
 globalThis.fetch=(()=>new Promise<Response>(resolve=>finish=resolve)) as typeof fetch;
 let received=false;
 try{
 const off=onSnapshot(collection(db,'children/test/documents'),()=>received=true,()=>{});
 assert.equal(getInitialLoadCount(),1);assert.equal(received,false);
 finish(new Response('[]'));await new Promise(resolve=>setTimeout(resolve,20));
 assert.equal(getInitialLoadCount(),0);assert.equal(received,true);off();
 const cancelled=onSnapshot(collection(db,'children/test/days'),()=>{},()=>{});
 assert.equal(getInitialLoadCount(),1);cancelled();assert.equal(getInitialLoadCount(),0);
 finish(new Response('[]'));await new Promise(resolve=>setTimeout(resolve,20));assert.equal(getInitialLoadCount(),0);
 }finally{globalThis.fetch=original;}
});
