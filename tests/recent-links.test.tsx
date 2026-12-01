import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('recent links restore visited views, deduplicate visits and survive remounts',async()=>{
 const window=new Window({url:'http://127.0.0.1:3030/'});
 for(const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator'])Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,cleanup}=await import('@testing-library/react');
 try {
  const {RecentLinks}=await import('../src/recent-links.tsx');const visits:string[][]=[];
  const onNavigate=(section:string,page:string)=>visits.push([section,page]);
  const ui=render(<RecentLinks section="Mi espacio" page="Resumen" onNavigate={onNavigate}/>);
  ui.rerender(<RecentLinks section="Mis finanzas" page="Movimientos" onNavigate={onNavigate}/>);
  ui.rerender(<RecentLinks section="Calendario" page="Agenda" onNavigate={onNavigate}/>);
  fireEvent.click(ui.getByRole('button',{name:'Movimientos · Mis finanzas'}));
  assert.deepEqual(visits,[['Mis finanzas','Movimientos']]);
  ui.rerender(<RecentLinks section="Mis finanzas" page="Movimientos" onNavigate={onNavigate}/>);
  ui.rerender(<RecentLinks section="Calendario" page="Agenda" onNavigate={onNavigate}/>);
  assert.equal(ui.getAllByRole('button',{name:'Movimientos · Mis finanzas'}).length,1);
  ui.unmount();
  const restored=render(<RecentLinks section="Mi espacio" page="Resumen" onNavigate={onNavigate}/>);
  assert.ok(restored.getByRole('button',{name:'Movimientos · Mis finanzas'}));
  assert.ok(restored.getByRole('button',{name:'Agenda · Calendario'}));
 }finally{cleanup();await window.happyDOM.close();}
});
