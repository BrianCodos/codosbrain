import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
test('importar posiciones requiere revisar y conserva clave de reintento', async()=>{
 const window=new Window({url:'http://localhost/'});
 for(const key of ['window','document','HTMLElement','HTMLInputElement','Event','MouseEvent','MutationObserver','navigator','sessionStorage'])Object.defineProperty(globalThis,key,{value:(window as any)[key],configurable:true,writable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
 const {InvestmentImport}=await import('../src/investment-import.tsx');
 const prior=globalThis.fetch;let writes=0,done=0;
 globalThis.fetch=(async(input,options)=>{if(options?.method){writes++;assert.equal(JSON.parse(String(options.body)).positions[0].quantity,'1.25');}return new Response(JSON.stringify(String(input).endsWith('/session')?{token:'t'}:{}));}) as typeof fetch;
 try{
  const ui=render(<InvestmentImport onDone={()=>{done++;}} onCancel={()=>{}}/>);
  fireEvent.change(ui.getByLabelText('Archivo de posiciones'),{target:{files:[{size:100,text:async()=>JSON.stringify({sourceKey:'test-source',date:'2026-12-03',reportedTotalMinor:'100',positions:[{symbol:'VOO',name:'Fondo',quantity:'1.25',totalValueMinor:'100',displayedPnlMinor:'0',displayedPnlPercent:'0'}]})}]}});
  await waitFor(()=>assert.ok(ui.getByText('VOO')));assert.equal(writes,0);
  fireEvent.click(ui.getByRole('button',{name:'Importar 1 posiciones'}));
  await waitFor(()=>assert.equal(done,1));assert.equal(writes,1);
 }finally{globalThis.fetch=prior;cleanup();await window.happyDOM.close();}
});
