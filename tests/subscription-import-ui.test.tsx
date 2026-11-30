import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
test('archivo de suscripciones: carga local, análisis explícito y borrador sin guardado automático',async()=>{
 const window=new Window({url:'http://localhost/'});for(const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator'])Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');const {SubscriptionImport}=await import('../src/subscription-import.tsx');let calls=0,chosen:any;
 try{const ui=render(<SubscriptionImport readFile={async()=>({text:'Servicio Música 19900',sourceFile:'servicio.txt',sourceHash:'abc'})} analyze={async()=>{calls++;return {items:[{name:'Música',amount:'19900',currency:'COP',cycle:'monthly',renewal:'',notes:'',evidence:'Servicio Música 19900'}]};}} onChoose={draft=>{chosen=draft;}}/>);
 fireEvent.change(ui.getByLabelText('Archivo de suscripciones'),{target:{files:[new window.File(['x'],'servicio.txt')]}});await waitFor(()=>assert.ok(ui.getByText('servicio.txt')));assert.equal(calls,0);
 fireEvent.click(ui.getByRole('button',{name:'Analizar con Gemini'}));await waitFor(()=>assert.ok(ui.getByRole('button',{name:'Revisar Música'})));assert.equal(chosen,undefined);
 fireEvent.click(ui.getByRole('button',{name:'Revisar Música'}));assert.equal((chosen as any).name,'Música');assert.equal(calls,1);
 }finally{cleanup();await window.happyDOM.close();}
});
