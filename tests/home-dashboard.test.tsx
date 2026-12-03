import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
test('inicio organiza día, semana y mes; navegar y reintentar no pierde los datos',async()=>{
 const window=new Window({url:'http://localhost/'});for(const k of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','localStorage'])Object.defineProperty(globalThis,k,{value:(window as any)[k],configurable:true});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup,within}=await import('@testing-library/react');const {Overview}=await import('../src/overview.tsx');const old=globalThis.fetch;
 let fail=false;globalThis.fetch=(async()=>fail?new Response('',{status:500}):Response.json({events:[{id:'meeting',title:'Revisión de diseño',kind:'meeting',source:'local',start:'2026-12-03T15:00:00Z',end:'2026-12-03T16:00:00Z',allDay:false,archived:false}]})) as typeof fetch;
 let chats=0;let destination='';
 try{const ui=render(<Overview today="2026-12-03" state={{memories:[],expenses:[],chat:[],totalCop:'0'}} finance={{calendar:[{id:'p',version:1,createdAt:'',concept:'Cuota pendiente',date:'2026-12-04',amountCop:'250000'},{id:'old',version:1,createdAt:'',concept:'Pago vencido',date:'2026-12-01',amountCop:'10000'}]}} visible onChat={()=>chats++} onOpen={(s,p)=>destination=s+'/'+p}/>);
 await waitFor(()=>assert.ok(within(ui.getByLabelText('Agenda del periodo')).getByText('Revisión de diseño')));
 assert.ok(ui.getByRole('heading',{name:'Tu semana, en orden.'}));assert.ok(within(ui.getByLabelText('Agenda del periodo')).getByText('Cuota pendiente'));
 assert.equal(ui.queryByText('Actividad reciente'),null);assert.equal(ui.queryByText('Memorias guardadas'),null);
 fireEvent.click(ui.getByRole('button',{name:'Día'}));assert.equal(within(ui.getByLabelText('Agenda del periodo')).queryByText('Cuota pendiente'),null);assert.ok(within(ui.getByLabelText('Agenda del periodo')).getByText('Revisión de diseño'));
 fireEvent.click(ui.getByRole('button',{name:'Periodo siguiente'}));assert.ok(within(ui.getByLabelText('Agenda del periodo')).getByText('Cuota pendiente'));assert.equal(within(ui.getByLabelText('Agenda del periodo')).queryByText('Revisión de diseño'),null);
 fireEvent.click(ui.getByRole('button',{name:'Hoy'}));fireEvent.click(ui.getByRole('button',{name:'Mes'}));assert.ok(within(ui.getByLabelText('Agenda del periodo')).getByText('Revisión de diseño'));assert.ok(within(ui.getByLabelText('Agenda del periodo')).getByText('Cuota pendiente'));
 fireEvent.click(ui.getByRole('button',{name:'Abrir conversación'}));assert.equal(chats,1);
 fireEvent.click(ui.getByRole('button',{name:'Ver calendario'}));assert.equal(destination,'Calendario/Calendario');
 fail=true;fireEvent.click(ui.getByRole('button',{name:'Actualizar organizador'}));await waitFor(()=>assert.ok(ui.getByRole('alert')));assert.ok(within(ui.getByLabelText('Agenda del periodo')).getByText('Revisión de diseño'));
 }finally{cleanup();globalThis.fetch=old;await window.happyDOM.close();}
});
