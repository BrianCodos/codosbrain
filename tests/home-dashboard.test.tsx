import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
test('inicio: resumen por áreas, importes exactos y chat como acción lateral',async()=>{
 const window=new Window({url:'http://localhost/'});for(const k of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','localStorage'])Object.defineProperty(globalThis,k,{value:(window as any)[k],configurable:true});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');const {Overview}=await import('../src/overview.tsx');const old=globalThis.fetch;
 globalThis.fetch=(async url=>new Response(JSON.stringify(String(url).endsWith('/information')?{rows:[{status:'review'}]}:{events:[]}))) as typeof fetch;
 let chats=0;let destination='';
 try{const ui=render(<Overview state={{memories:[],expenses:[],chat:[],totalCop:'0',chatMemoryCount:2}} finance={{accounts:[{id:'a',version:1,createdAt:'2026-11-30',name:'Cuenta principal',balanceMinor:'250000050'}],budgets:[],movements:[{id:'m',version:1,createdAt:'2026-11-30',concept:'Compra registrada',amountCop:'55000',kind:'expense',date:'2026-11-30',category:'Hogar'}],calendar:[],debts:[],investments:[]}} visible onChat={()=>chats++} onOpen={(s,p)=>destination=s+'/'+p}/>);
 assert.ok(ui.getByRole('region',{name:'Actividad reciente'}));assert.equal(ui.queryByRole('region',{name:'Chat local'}),null);
 assert.ok(ui.getByText('2.500.000,50 COP'));assert.ok(ui.getByText('Compra registrada'));
 await waitFor(()=>assert.ok(ui.getByText('1 por revisar')));
 fireEvent.click(ui.getByRole('button',{name:'Abrir conversación'}));assert.equal(chats,1);
 fireEvent.click(ui.getByRole('button',{name:'Ver memoria'}));assert.equal(destination,'Configuración/Memoria');
 }finally{cleanup();globalThis.fetch=old;await window.happyDOM.close();}
});
