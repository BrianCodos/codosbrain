import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('frequent views count transitions, exclude chats, rank three and persist; pins enforce five without eviction',async()=>{
 const window=new Window({url:'http://127.0.0.1:3030/'});
 for(const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator'])Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,cleanup}=await import('@testing-library/react');
 try {
  const {useNavigationShortcuts,NavigationShortcuts,PinView}=await import('../src/recent-links.tsx');
  const {StrictMode}=await import('react');
  const navigated:string[][]=[];
  function Harness({section='Mis finanzas',page}:{section?:any;page:string}){
   const model=useNavigationShortcuts({section,page});
   return <><PinView model={model}/><NavigationShortcuts model={model} onNavigate={(section,page)=>navigated.push([section,page])}/></>;
  }
  const ui=render(<StrictMode><Harness page="Cuentas"/></StrictMode>);
  const visit=(page:string,section='Mis finanzas')=>ui.rerender(<StrictMode><Harness section={section} page={page}/></StrictMode>);
  visit('Movimientos');visit('Cuentas');visit('Cuentas');visit('Deudas');visit('Cuentas');visit('Inversiones');visit('Conversación','Mi espacio');
  const frequent=ui.getByRole('navigation',{name:'Vistas más visitadas'});
  assert.deepEqual(Array.from(frequent.querySelectorAll('button')).map(b=>b.getAttribute('aria-label')),['Cuentas · Mis finanzas','Inversiones · Mis finanzas','Deudas · Mis finanzas']);
  const saved=JSON.parse(window.localStorage.getItem('codosbrain.navigation-shortcuts.v2')!);
  assert.equal(saved.visits.find((v:any)=>v.page==='Cuentas').count,3);
  assert.equal(saved.visits.some((v:any)=>v.page==='Conversación'),false);
  fireEvent.click(ui.getByRole('button',{name:'Cuentas · Mis finanzas'}));
  assert.deepEqual(navigated,[['Mis finanzas','Cuentas']]);
  for(const page of ['Resumen','Presupuestos','Movimientos','Cuentas','Deudas']){
   visit(page);fireEvent.click(ui.getByRole('button',{name:'Fijar esta vista'}));
  }
  visit('Inversiones');fireEvent.click(ui.getByRole('button',{name:'Fijar esta vista'}));
  assert.match(ui.getByRole('status').textContent!,/Desfija/);
  assert.equal(ui.getByRole('navigation',{name:'Vistas fijadas'}).querySelectorAll('button[aria-label^="Desfijar"]').length,5);
  fireEvent.click(ui.getByRole('button',{name:'Desfijar Resumen · Mis finanzas'}));
  fireEvent.click(ui.getByRole('button',{name:'Fijar esta vista'}));
  assert.ok(ui.getByRole('button',{name:'Desfijar Inversiones · Mis finanzas'}));
  ui.unmount();
  const restored=render(<Harness section="Mi espacio" page="Conversación"/>);
  assert.ok(restored.getByRole('button',{name:'Desfijar Inversiones · Mis finanzas'}));
  assert.equal(restored.queryByRole('button',{name:'Desfijar Resumen · Mis finanzas'}),null);
  assert.ok(restored.getAllByRole('button',{name:'Cuentas · Mis finanzas'}).length);
 }finally{cleanup();await window.happyDOM.close();}
});
