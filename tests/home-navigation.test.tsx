import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
test('inicio sin barra contextual; conversación accesible directamente y conserva borrador',async()=>{
 const window=new Window({url:'http://localhost/',width:1540,height:1262});for(const k of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','localStorage','sessionStorage'])Object.defineProperty(globalThis,k,{value:(window as any)[k],configurable:true});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,within,cleanup}=await import('@testing-library/react');const {App}=await import('../src/App.tsx');const old=globalThis.fetch;
 globalThis.fetch=(async url=>Response.json(String(url).endsWith('/finance')?{accounts:[],budgets:[],movements:[],calendar:[],debts:[],investments:[],subscriptions:[]}:String(url).endsWith('/agent')?{configured:false,enabled:false}:String(url).endsWith('/chat/context')?null:{memories:[],expenses:[],chat:[],totalCop:'0',events:[]})) as typeof fetch;
 try{const ui=render(<App/>);await waitFor(()=>assert.ok(ui.getByRole('heading',{name:'Tu semana, en orden.'})));
 const nav=within(ui.getByRole('navigation',{name:'Navegación principal'}));
 fireEvent.click(nav.getByRole('button',{name:'Mi espacio'}));
 assert.equal((ui.getByRole('button',{name:'Volver a la página anterior'}) as HTMLButtonElement).disabled,true);
 assert.equal(ui.queryByLabelText('Menú contextual'),null);fireEvent.click(nav.getByRole('button',{name:'Conversación'}));
 const input=ui.getByLabelText('Escribe a CodosBrain');fireEvent.change(input,{target:{value:'Mi plan para hoy'}});
 assert.equal(nav.getByRole('button',{name:'Conversación'}).getAttribute('aria-current'),'page');
 fireEvent.click(nav.getByRole('button',{name:'Mi espacio'}));assert.ok(ui.getByRole('heading',{name:'Tu semana, en orden.'}));assert.equal(ui.queryByLabelText('Menú contextual'),null);
 fireEvent.click(nav.getByRole('button',{name:'Mis finanzas'}));assert.ok(ui.getByLabelText('Menú contextual'));
 fireEvent.click(nav.getByRole('button',{name:'Mi espacio'}));
 fireEvent.click(ui.getByRole('button',{name:'Volver a la página anterior'}));
 assert.ok(ui.getByLabelText('Menú contextual'));
 assert.equal(nav.getByRole('button',{name:'Mis finanzas'}).getAttribute('aria-current'),'page');
 fireEvent.click(ui.getByRole('button',{name:'Volver a la página anterior'}));
 assert.equal(ui.queryByLabelText('Menú contextual'),null);
 fireEvent.click(nav.getByRole('button',{name:'Conversación'}));assert.equal((ui.getByLabelText('Escribe a CodosBrain') as HTMLTextAreaElement).value,'Mi plan para hoy');
 }finally{cleanup();globalThis.fetch=old;await window.happyDOM.close();}
});

