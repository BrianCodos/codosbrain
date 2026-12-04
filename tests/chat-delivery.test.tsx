import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
test('envío inmediato, indicador pendiente y reintento conservan identidad sin duplicar',async()=>{
 const window=new Window({url:'http://localhost/',width:1540,height:1262});
 for(const k of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','localStorage','sessionStorage'])Object.defineProperty(globalThis,k,{value:(window as any)[k],configurable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,within,cleanup,act}=await import('@testing-library/react');const {App}=await import('../src/App.tsx');const old=globalThis.fetch;
 const entries:any[]=[],keys:string[]=[];let reject!:(e:Error)=>void,resolve!:(r:Response)=>void;
 globalThis.fetch=(async (url,init)=>{
  if(String(url).endsWith('/chat')&&init?.method){const body=JSON.parse(String(init.body));keys.push(body.idempotencyKey);return new Promise<Response>((yes,no)=>{resolve=yes;reject=no;});}
  return Response.json(String(url).endsWith('/finance')?{accounts:[],budgets:[],movements:[],calendar:[],debts:[],investments:[],subscriptions:[],cards:[]}:String(url).endsWith('/agent')?{configured:true,enabled:true}:String(url).endsWith('/chat/context')?null:String(url).endsWith('/notifications')?{items:[],preferences:{days:7,enabled:true}}:{memories:[],expenses:[],chat:entries,totalCop:'0',events:[]});
 }) as typeof fetch;
 try{const ui=render(<App/>);await waitFor(()=>assert.ok(ui.getByRole('heading',{name:'Tu semana, en orden.'})));
 fireEvent.click(within(ui.getByRole('navigation',{name:'Navegación principal'})).getByRole('button',{name:'Conversación'}));
 fireEvent.change(ui.getByLabelText('Escribe a CodosBrain'),{target:{value:'Organiza mi tarde'}});fireEvent.click(ui.getByRole('button',{name:'Enviar'}));
 assert.ok(ui.getByText('Organiza mi tarde',{selector:'p'}));assert.ok(ui.getByRole('status',{name:'CodosBrain está pensando'}));
 await waitFor(()=>assert.equal(keys.length,1));await act(async()=>reject(new Error('Sin conexión')));
 assert.ok(ui.getByRole('button',{name:'Reintentar mensaje'}));assert.equal(ui.queryByRole('status',{name:'CodosBrain está pensando'}),null);
 fireEvent.click(ui.getByRole('button',{name:'Reintentar mensaje'}));await waitFor(()=>assert.equal(keys.length,2));assert.equal(keys[0],keys[1]);
 const saved={id:'reply',text:'Organiza mi tarde',reply:'Respuesta de prueba',createdAt:new Date().toISOString(),idempotencyKey:keys[1]};entries.push(saved);
 await act(async()=>resolve(Response.json(saved)));await waitFor(()=>assert.ok(ui.getByText('Respuesta de prueba')));
 assert.equal(ui.getAllByText('Organiza mi tarde',{selector:'p'}).length,1);assert.equal(ui.queryByRole('status',{name:'CodosBrain está pensando'}),null);
 }finally{cleanup();globalThis.fetch=old;await window.happyDOM.close();}
});
