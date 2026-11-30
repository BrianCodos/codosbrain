// Component simulation only: no browser, network or production data.
import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url)).replace(/[\\/]$/, '');
const require=createRequire(root+'/package.json');
const load=async name=>import(pathToFileURL(require.resolve(name)).href);
const {Window}=await load('happy-dom');
const win=new Window({url:'https://component.invalid',settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true,disableIframePageLoading:true}});
for(const key of ['window','document','navigator','HTMLElement','HTMLInputElement','HTMLFormElement','MutationObserver','Event','MouseEvent','KeyboardEvent','FormData','sessionStorage','localStorage','getComputedStyle']){
 const value=key==='window'?win:key==='document'?win.document:win[key];
 if(value!==undefined)Object.defineProperty(globalThis,key,{value:typeof value==='function'&&key==='getComputedStyle'?value.bind(win):value,configurable:true,writable:true});
}
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {openStore}=await import(pathToFileURL(root+'/.test-data/compiled/server/store.js').href);
const store=openStore(':memory:');
const reads=[];
globalThis.fetch=async (url,options={})=>{
 reads.push(String(url));
 const path=String(url).replace(/^\/api/,'');
 const body=options.body?JSON.parse(options.body):undefined;
 try{
 let result;
 if(path==='/session') result={token:'in-process-only',mode:'local-sin-ia'};
 else if(path==='/state')result={expenses:store.listExpenses(),memories:store.listMemories(),chat:store.listChat(),totalCop:store.listExpenses().reduce((a,e)=>a+BigInt(e.amountCop),0n).toString()};
 else if(path==='/finance')result=store.finance.state();
 else if(path.startsWith('/finance/'))result=store.finance.write(path.split('/')[2],body);
 else if(path==='/memories')result=store.addMemory(body);
 else if(path.startsWith('/memories/'))result=store.editMemory(path.split('/')[2],body);
 else if(path==='/chat')result=store.sendCommand(body);
 else if(path==='/expenses')result=store.addExpense(body);
 else throw new Error('Unimplemented test path: '+path);
 return new Response(JSON.stringify(result),{status:200,headers:{'Content-Type':'application/json'}});
 }catch(e){return new Response(JSON.stringify({error:e.message}),{status:400,headers:{'Content-Type':'application/json'}});}
};
const {createElement}=await load('react');
const {render,screen,within,waitFor,cleanup}=await load('@testing-library/react');
const userEventModule=await load('@testing-library/user-event');
const userEvent=userEventModule.default?.default ?? userEventModule.default ?? userEventModule.userEvent;
const user=userEvent.setup({document:win.document});
const {App}=await import(pathToFileURL(root+'/.test-data/compiled/src/App.js').href);
const evidence=[];
const primary=()=>screen.getByRole('navigation',{name:'Navegación principal'});
const contextual=()=>screen.getByRole('navigation',{name:'Navegación contextual'});
async function main(name){await user.click(within(primary()).getByRole('button',{name,exact:true}));}
async function sub(name){await user.click(within(contextual()).getByRole('button',{name,exact:true}));}
async function field(form,name,value){const input=form.querySelector('[name="'+name+'"]');assert.ok(input,name);if(input.tagName==='SELECT')await user.selectOptions(input,value);else {await user.clear(input);await user.type(input,value);}}
try{
 render(createElement(App));
 await waitFor(()=>assert.ok(reads.includes('/api/finance')));
 for(const [section,options] of Object.entries({
 'Mi espacio':['Resumen','Actividad'],
 'Mi cerebro':['Conversación','Comandos'],
 'Mis finanzas':['Resumen','Presupuestos','Movimientos','Cuentas','Deudas','Calendario de pagos','Inversiones','Archivados'],
 'Memoria':['Todas','Crear','Procedencia'],
 'Documentos':['Biblioteca'],
 'Preferencias':['General','Privacidad','Almacenamiento']
 })){
  await main(section);
  for(const option of options)assert.ok(within(contextual()).getByRole('button',{name:option,exact:true}));
  evidence.push({section,contextualOptionsVerified:options.length});
 }
 await main('Mis finanzas');await sub('Cuentas');
 let region=screen.getByRole('region',{name:'Cuentas'});let form=within(region).getByRole('button',{name:'Crear cuenta',exact:true}).closest('form');
 await field(form,'name','Cuenta sintética DOM');await field(form,'type','cash');await field(form,'initialCop','100000');
 await user.click(within(form).getByRole('button',{name:'Crear cuenta',exact:true}));
 await waitFor(()=>assert.equal(store.finance.state().accounts.length,1));
 const account=store.finance.state().accounts[0];
 await sub('Movimientos');region=screen.getByRole('region',{name:'Movimientos'});form=within(region).getByRole('button',{name:'Registrar movimiento',exact:true}).closest('form');
 await field(form,'kind','expense');await field(form,'concept','Gasto sintético DOM');await field(form,'amountCop','2500');await field(form,'category','Prueba');await field(form,'date','2026-10-20');await field(form,'accountId',account.id);
 await user.click(within(form).getByRole('button',{name:'Registrar movimiento',exact:true}));
 await waitFor(()=>assert.equal(store.finance.state().movements.length,1));
 assert.equal(store.finance.state().accounts[0].balanceCop,'97500');
 assert.equal(store.listExpenses().length,1);
 evidence.push({flow:'account -> expense UI -> real in-memory SQLite',balanceCop:'97500',expenses:1});
 async function submitFinance(page,title,values,verify){
  await sub(page);
  const area=screen.getByRole('region',{name:page});
  const button=within(area).getByRole('button',{name:title,exact:true});
  const target=button.closest('form');
  for(const [name,value] of Object.entries(values))await field(target,name,value);
  await user.click(button);
  await waitFor(verify);
  await waitFor(()=>assert.equal(button.disabled,false));
 }
 await submitFinance('Presupuestos','Crear presupuesto',{name:'Presupuesto sintético DOM',limitCop:'20000',start:'2026-10-01',end:'2026-10-31'},()=>assert.equal(store.finance.state().budgets.length,1));
 const budget=store.finance.state().budgets[0];
 await user.selectOptions(within(screen.getByRole('region',{name:'Presupuestos'})).getByLabelText('Seleccionar presupuesto'),budget.id);
 await submitFinance('Presupuestos','Añadir categoría',{name:'Prueba presupuestada',allocatedCop:'5000'},()=>assert.equal(store.finance.state().categories.length,1));
 await submitFinance('Movimientos','Registrar movimiento',{kind:'expense',concept:'Gasto presupuestado DOM',amountCop:'1200',category:'Prueba presupuestada',date:'2026-10-20',accountId:account.id,budgetId:budget.id},()=>assert.equal(store.finance.state().movements.length,2));
 assert.equal(store.finance.state().budgets[0].spentCop,'1200');
 await submitFinance('Deudas','Registrar deuda',{creditor:'Acreedor sintético',concept:'Deuda de prueba DOM',principalCop:'5000',date:'2026-10-01'},()=>assert.equal(store.finance.state().debts.length,1));
 const debt=store.finance.state().debts[0];
 await submitFinance('Deudas','Registrar abono',{debtId:debt.id,amountCop:'1000',date:'2026-10-20',accountId:account.id},()=>assert.equal(store.finance.state().payments.length,1));
 assert.equal(store.finance.state().debts[0].remainingCop,(5000n-1000n).toString());
 const actualBalance=(100000n-2500n-1200n-1000n).toString();
 assert.equal(store.finance.state().accounts[0].balanceCop,actualBalance);
 await submitFinance('Calendario de pagos','Crear obligación',{concept:'Recordatorio sintético DOM',amountCop:'1500',date:'2026-10-21'},()=>assert.equal(store.finance.state().calendar.length,1));
 await submitFinance('Calendario de pagos','Marcar atendida',{},()=>assert.equal(store.finance.state().calendar[0].attended,true));
 assert.equal(store.finance.state().accounts[0].balanceCop,actualBalance);
 await submitFinance('Inversiones','Registrar posición',{symbol:'COP_TEST',currency:'COP',quantity:'2',costMinor:'1000',valueMinor:'1200'},()=>assert.equal(store.finance.state().investments.length,1));
 await submitFinance('Inversiones','Registrar posición',{symbol:'USD_TEST',currency:'USD',quantity:'2',costMinor:'100',valueMinor:'150'},()=>assert.equal(store.finance.state().investments.length,2));
 assert.equal(store.finance.state().investmentTotals.find(row=>row.currency==='COP').costMinor,(2n*1000n).toString());
 assert.equal(store.finance.state().investmentTotals.find(row=>row.currency==='USD').costMinor,(2n*100n).toString());
 await sub('Presupuestos');
 await user.click(screen.getByRole('button',{name:'Archivar presupuesto',exact:true}));
 await user.click(within(screen.getByRole('alertdialog',{name:'Confirmar cambio de archivo'})).getByRole('button',{name:'Confirmar',exact:true}));
 await waitFor(()=>assert.equal(store.finance.state().budgets[0].archived,true));
 await sub('Archivados');
 await user.click(screen.getByRole('button',{name:'Restaurar presupuesto',exact:true}));
 await user.click(within(screen.getByRole('alertdialog',{name:'Confirmar cambio de archivo'})).getByRole('button',{name:'Confirmar',exact:true}));
 await waitFor(()=>assert.equal(store.finance.state().budgets[0].archived,false));
 assert.equal(store.finance.state().budgets[0].spentCop,'1200');
 evidence.push({flow:'budget/category/linked expense/debt payment/calendar/manual investments/archive+restore via UI',result:'OK',balanceCop:actualBalance});
 await sub('Movimientos');
 await main('Memoria');await main('Mis finanzas');
 assert.equal(within(contextual()).getByRole('button',{name:'Movimientos',exact:true}).getAttribute('aria-current'),'page');
 evidence.push({flow:'contextual selection remembered after switching sections',result:'OK'});
 assert.ok(reads.every(path=>path.startsWith('/api/')));
 console.log(JSON.stringify({result:'OK',kind:'happy-dom interaction simulation, NOT browser/visual test',networkRequests:0,evidence},null,2));
}finally{cleanup();store.close();await win.happyDOM.abort();win.close();}
