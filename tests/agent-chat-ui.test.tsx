import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
test('chat renders reviewable actions, actual sources and confirmation controls',async()=>{
 const window=new Window({url:'http://localhost/'});for(const k of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator'])Object.defineProperty(globalThis,k,{value:(window as any)[k],configurable:true});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,cleanup}=await import('@testing-library/react');const {Chat}=await import('../src/chat.tsx');let confirmed='';
 try{const ui=render(<Chat entries={[{id:'t',text:'Recuerda mi preferencia',reply:'Revisa la propuesta',createdAt:'2026-11-30',idempotencyKey:'x',agent:{turnId:'t',status:'complete',sources:[{ref:'memories:m',title:'Preferencias'}],trace:[],actions:[{id:'a',turnId:'t',kind:'remember',input:{text:'Prefiero respuestas breves'},status:'pending',createdAt:'2026-11-30'}]}}]} draft="" onDraft={()=>{}} onSend={()=>{}} busy={false} onDecide={(id,yes)=>{confirmed=id+':'+yes;}}/>);
 assert.ok(ui.getByText('Prefiero respuestas breves'));assert.ok(ui.getByText('Preferencias'));
 fireEvent.click(ui.getByRole('button',{name:'Confirmar cambio'}));assert.equal(confirmed,'a:true');
 fireEvent.click(ui.getByRole('button',{name:'Cancelar propuesta'}));assert.equal(confirmed,'a:false');
 }finally{cleanup();await window.happyDOM.close();}
});
