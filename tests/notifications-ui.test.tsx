import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import {NotificationCenter} from '../src/notifications.tsx';
test('centro de avisos permite leer, posponer y abrir el origen',async()=>{
 const win=new Window();for(const key of ['window','document','HTMLElement','HTMLDialogElement','Event','MouseEvent','navigator','MutationObserver'])Object.defineProperty(globalThis,key,{value:(win as any)[key],configurable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup,act}=await import('@testing-library/react');
 let item:any={id:'bill:1',title:'Internet',date:'2026-12-03',category:'payment',severity:'today',section:'Suscripciones',page:'Activas',sourceId:'1',read:false,dismissed:false,snoozedUntil:''};let opened='';
 const api=async(path:string,body?:any)=>{if(path.endsWith('/state')){if(body.action==='read')item.read=true;if(body.action==='snooze')item.snoozedUntil='2099-01-01T00:00:00Z';}return {items:[{...item}],preferences:{enabled:true,days:7}};};
 try{
   const ui=render(<NotificationCenter api={api as any} onOpen={(section)=>{opened=section;}}/>);
  await waitFor(()=>assert.ok(ui.getByRole('button',{name:'Notificaciones, 1 sin leer'}))); 
  const trigger=ui.getByRole('button',{name:'Notificaciones, 1 sin leer'});
  assert.equal(trigger.classList.contains('ui-button'),false,'el menú usa NavItem, sin estilos de Button mezclados');
  assert.ok(trigger.querySelector('.nav-label'));
  assert.ok(trigger.querySelector('.nav-icon'));
  fireEvent.click(ui.getByRole('button',{name:'Notificaciones, 1 sin leer'}));
   fireEvent.click(ui.getByRole('button',{name:'Marcar como leído: Internet'}));
  await waitFor(()=>assert.ok(ui.getByRole('button',{name:'Marcar como no leído: Internet'})));
  fireEvent.click(ui.getByRole('button',{name:'Abrir Internet'}));assert.equal(opened,'Suscripciones');
  assert.equal(document.activeElement,trigger,'al cerrar se devuelve el foco al disparador');
  fireEvent.click(ui.getByRole('button',{name:'Notificaciones, 0 sin leer'}));
  await act(async()=>{fireEvent.click(ui.getByRole('button',{name:'Posponer 24 horas: Internet'}));});
  await waitFor(()=>assert.equal(ui.queryByRole('button',{name:'Abrir Internet'}),null));
 }finally{cleanup();await win.happyDOM.close();}
});
