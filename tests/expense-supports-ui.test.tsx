import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {ExpenseSupports} from '../src/expense-supports.tsx';
import {toMonymiBudgets} from '../src/monymi-adapter.ts';
import {Window} from 'happy-dom';
test('acciones del gasto ordenadas, editar visible y eliminar requiere confirmación',async()=>{
 const window=new Window({url:'http://localhost/'});
 for(const key of ['window','document','HTMLElement','HTMLInputElement','HTMLDialogElement','Event','MouseEvent','MutationObserver','navigator','requestAnimationFrame','sessionStorage'])Object.defineProperty(globalThis,key,{value:(window as any)[key],configurable:true,writable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};window.HTMLDialogElement.prototype.close=function(){this.open=false;};
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const {ExpenseHistoryCard}=await import('../src/monymi/components/ExpenseHistoryCard.tsx');
 const {ConfirmProvider}=await import('../src/monymi/contexts/ConfirmContext.tsx');
 let edited='',deleted='';
 try{
  const ui=render(<ConfirmProvider><ExpenseHistoryCard expenses={[{id:'e',description:'Compra',amount:100,date:'2026-12-03',categoryId:'c'} as any]} categories={[]} compact onUploadReceipt={async()=>{}} onEditExpense={id=>{edited=id;}} onDeleteExpense={id=>{deleted=id;}}/></ConfirmProvider>);
  const actions=ui.getByRole('group',{name:'Acciones de Compra'});
  assert.deepEqual(Array.from(actions.querySelectorAll('button')).map(el=>el.getAttribute('aria-label')),['Adjuntar soporte a Compra','Eliminar gasto Compra','Editar gasto Compra']);
  fireEvent.click(ui.getByRole('button',{name:'Editar gasto Compra'}));assert.equal(edited,'e');
  fireEvent.click(ui.getByRole('button',{name:'Eliminar gasto Compra'}));assert.equal(deleted,'');
  fireEvent.click(ui.getByRole('button',{name:'Cancelar'}));assert.equal(deleted,'');
  fireEvent.click(ui.getByRole('button',{name:'Eliminar gasto Compra'}));
  fireEvent.click(ui.getByRole('button',{name:/^Eliminar$/}));await waitFor(()=>assert.equal(deleted,'e'));
 }finally{cleanup();await window.happyDOM.close();}
});
test('los soportes se conservan en el adaptador y se consultan desde el gasto',()=>{
 const receipts=[{id:'d',url:'/api/documents/d/file',path:'d',fileName:'Factura.pdf',mimeType:'application/pdf',uploadedAt:'2026-12-03'}];
 const budgets=toMonymiBudgets({budgets:[{id:'b',name:'Mes',limitCop:'100',version:1,createdAt:''}],movements:[{id:'m',budgetId:'b',kind:'expense',amountCop:'10',date:'2026-12-03',concept:'Compra',fileIds:['d'],receipts,version:1,createdAt:''}]} as any);
 assert.deepEqual(budgets[0].expenses[0].receipts,receipts);
 const html=renderToStaticMarkup(<ExpenseSupports receipts={receipts} expenseName="Compra" onUpload={async()=>{}}/>);
 assert.match(html,/Factura.pdf/);assert.match(html,/\/api\/documents\/d\/file/);assert.doesNotMatch(html,/Adjuntar soporte a Compra/);
 const empty=renderToStaticMarkup(<ExpenseSupports expenseName="Compra" onUpload={async()=>{}}/>);
 assert.match(empty,/Adjuntar soporte a Compra/);assert.doesNotMatch(empty,/Ver soporte/);
});
test('formulario guarda archivo y gasto juntos; reintento no duplica archivo ni cambia clave',async()=>{
 const window=new Window({url:'http://localhost/'});
 for(const key of ['window','document','HTMLElement','HTMLInputElement','Event','MouseEvent','MutationObserver','navigator','requestAnimationFrame','sessionStorage','FileReader','File'])Object.defineProperty(globalThis,key,{value:(window as any)[key],configurable:true,writable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const {MonymiWorkspace}=await import('../src/monymi-workspace.tsx');
 const prior=globalThis.fetch,files:any[]=[],writes:any[]=[];let refreshed=0;
 globalThis.fetch=(async(url,options)=>{
  if(String(url).endsWith('/session'))return new Response(JSON.stringify({token:'test'}));
  const body=JSON.parse(String(options?.body));
  if(String(url).endsWith('/attachments')){files.push(body);return new Response(JSON.stringify({id:'doc',name:'recibo.txt'}));}
  writes.push(body);return new Response(JSON.stringify(writes.length===1?{error:'Fallo temporal'}:{id:'expense'}),{status:writes.length===1?503:201});
 }) as typeof fetch;
 try{
  const ui=render(<MonymiWorkspace page="Registrar gasto" selectedBudget="b" onSelectBudget={()=>{}} actions={{busy:false,execute:fn=>fn(),refresh:async()=>{refreshed++;}}} data={{budgets:[{id:'b',version:1,createdAt:'',name:'Mes',limitCop:'1000',start:'2026-12-01',end:'2026-12-31'}],categories:[{id:'c',budgetId:'b',version:1,createdAt:'',name:'Comida',allocatedCop:'1000'}]}}/>);
  fireEvent.change(ui.getByLabelText('Categoría'),{target:{value:'c'}});
  fireEvent.change(ui.getByLabelText('Concepto'),{target:{value:'Compra'}});
  fireEvent.change(ui.getByLabelText('Monto'),{target:{value:'100'}});
  fireEvent.change(ui.getByLabelText('Soporte del gasto'),{target:{files:[new window.File(['Recibo'],'recibo.txt',{type:'text/plain'})]}});
  fireEvent.submit(ui.getByLabelText('Concepto').closest('form')!);
  await waitFor(()=>assert.equal(writes.length,1));await waitFor(()=>assert.ok(ui.getByText('Fallo temporal')));
  assert.equal(refreshed,0);assert.deepEqual(writes[0].fileIds,['doc']);
  fireEvent.submit(ui.getByLabelText('Concepto').closest('form')!);
  await waitFor(()=>assert.equal(refreshed,1));
  assert.equal(files[0].idempotencyKey,files[1].idempotencyKey);assert.equal(writes[0].idempotencyKey,writes[1].idempotencyKey);
 }finally{globalThis.fetch=prior;cleanup();await window.happyDOM.close();}
});
