import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { parseDebtText } from '../src/debt-import.ts';
test('deuda: muestra ejemplo y cuotas; importar exige revisión, conserva error y solo confirma al guardar',async()=>{
 const window=new Window({url:'http://localhost/'});
 for(const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator'])Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const {DebtWorkspace}=await import('../src/debt-workspace.tsx');
 let writes=0,fail=true;
 const imported={draft:parseDebtText('Acreedor: Entidad\nConcepto: Préstamo\nCapital: 1000\nFecha de inicio: 2026-11-30\nPrimera cuota: 2026-12-31\nPlazo: 3\nTasa mensual: 1\nSeguro mensual: 5'),sourceFile:'credito.txt',sourceHash:'b'.repeat(64),text:'Capital: 1000'};
 try {
  const ui=render(<DebtWorkspace debts={[]} payments={[]} onPay={()=>{}} onEdit={()=>{}} readFile={async()=>imported} onSave={async body=>{writes++;assert.equal(body.sourceFile,'credito.txt');if(fail)throw new Error('No se guardó');return {id:'saved',...body};}}/>);
  assert.ok(ui.getByRole('table',{name:'Deudas'}));
  assert.equal(ui.queryByRole('heading',{name:'Crédito de libre inversión'}),null);
  fireEvent.click(ui.getByRole('button',{name:'Ver Crédito de libre inversión'}));
  assert.ok(ui.getByText('Crédito de libre inversión'));assert.doesNotMatch(ui.container.textContent??'',/demo|fictici/i);
  fireEvent.click(ui.getByRole('button',{name:'Cuotas'}));assert.ok(ui.getByRole('table',{name:'Plan de cuotas'}));
  assert.equal(ui.container.querySelectorAll('tbody tr').length,24);assert.equal(writes,0);
  fireEvent.click(ui.getByRole('button',{name:'Importar archivo'}));
  fireEvent.change(ui.getByLabelText('Archivo de crédito'),{target:{files:[new window.File(['x'],'credito.txt')]}});
  await waitFor(()=>assert.equal((ui.getByLabelText('Acreedor') as HTMLInputElement).value,'Entidad'));
  assert.equal(writes,0);
  fireEvent.submit(ui.getByRole('form',{name:'Registrar deuda'}));await waitFor(()=>assert.ok(ui.getByText('No se guardó')));
  assert.equal((ui.getByLabelText('Capital COP') as HTMLInputElement).value,'1000');assert.equal(ui.queryByText('Deuda guardada.'),null);
  fail=false;fireEvent.submit(ui.getByRole('form',{name:'Registrar deuda'}));await waitFor(()=>assert.ok(ui.getByText('Deuda guardada.')));assert.equal(writes,2);
 }finally{cleanup();await window.happyDOM.close();}
});
