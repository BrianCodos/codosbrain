import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
test('agenda can float, dock and hide without losing its content; table view stays visible',async()=>{
 const window=new Window({url:'http://127.0.0.1:3030'});
 for(const key of ['window','document','HTMLElement','Event','MouseEvent','KeyboardEvent','MutationObserver','navigator','localStorage'])Object.defineProperty(globalThis,key,{value:(window as any)[key],configurable:true});
 const {render,fireEvent,cleanup}=await import('@testing-library/react');
 const {CalendarLayout,CalendarAgendaHeader}=await import('../src/month-calendar.tsx');
 try{
  const aside=<section><CalendarAgendaHeader onClear={()=>{}}/><input aria-label="Nota" defaultValue="Borrador"/></section>;
  const ui=render(<CalendarLayout aside={aside}><p>Mes</p></CalendarLayout>);
  fireEvent.click(ui.getByRole('button',{name:'Desacoplar agenda'}));assert.equal(ui.container.querySelector('.ui-calendar-layout')?.getAttribute('data-agenda-mode'),'floating');
  fireEvent.click(ui.getByRole('button',{name:'Acoplar agenda'}));
  fireEvent.click(ui.getByRole('button',{name:'Ocultar agenda'}));assert.equal(ui.queryByRole('textbox',{name:'Nota'}),null);
  fireEvent.click(ui.getByRole('button',{name:'Mostrar agenda'}));assert.equal((ui.getByRole('textbox',{name:'Nota'}) as HTMLInputElement).value,'Borrador');
  fireEvent.click(ui.getByRole('button',{name:'Ocultar agenda'}));
  ui.rerender(<CalendarLayout stacked aside={aside}><p>Mes</p></CalendarLayout>);
  assert.ok(ui.getByRole('textbox',{name:'Nota'}));assert.equal(ui.queryByRole('button',{name:'Desacoplar agenda'}),null);
 }finally{cleanup();await window.happyDOM.close();}
});
