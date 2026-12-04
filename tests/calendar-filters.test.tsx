import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import {Reminders} from '../src/reminders.tsx';
import {SectionTools} from '../src/page-toolbar.tsx';
test('filtros junto al calendario, factura enlazada sin editor duplicado',async()=>{
 const win=new Window();for(const k of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator'])Object.defineProperty(globalThis,k,{value:(win as any)[k],configurable:true});
 const {render,waitFor,within,cleanup}=await import('@testing-library/react');
 const api=async()=>({events:[{id:'bill:1',title:'Internet guardado',start:'2026-12-04',end:'2026-12-05',allDay:true,kind:'bill',source:'local',managedBy:'subscriptions',amountMinor:'10050',currency:'USD',notes:'',location:'',archived:false}],google:{connected:false}});
 try{const ui=render(<SectionTools breadcrumb={<span>Ruta</span>}><Reminders page="Calendario" initialMonth="2026-12" api={api as any}/></SectionTools>);
 await waitFor(()=>assert.ok(ui.getByRole('article',{name:'Internet guardado'})));
 const filters=ui.getByRole('group',{name:'Filtros del calendario'});assert.equal(filters.closest('.section-context-bar'),null);
 assert.ok(ui.getByRole('article',{name:'Internet guardado'}).textContent?.includes('100,50 USD'));
 assert.equal(within(ui.getByRole('article',{name:'Internet guardado'})).queryByRole('button',{name:'Editar'}),null);
 }finally{cleanup();await win.happyDOM.close();}
});
