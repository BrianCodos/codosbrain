import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';

test('composer acepta imágenes pegadas y archivos arrastrados sin interceptar texto',async()=>{
 const window=new Window({url:'http://localhost/'});
 for(const k of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','File'])Object.defineProperty(globalThis,k,{value:(window as any)[k],configurable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,cleanup}=await import('@testing-library/react');const {ChatComposer}=await import('../src/chat.tsx');const uploaded:File[][]=[];
 try{const ui=render(<ChatComposer draft="" onDraft={()=>{}} onSend={()=>{}} busy={false} onFiles={files=>uploaded.push(files)}/>);
 const input=ui.getByLabelText('Escribe a CodosBrain'),photo=new File(['image'],'foto.png',{type:'image/png'});
 fireEvent.paste(input,{clipboardData:{files:[photo],items:[{kind:'file',getAsFile:()=>photo}]}});
 assert.equal(uploaded.length,1);assert.equal(uploaded[0][0].name,'foto.png');
 fireEvent.drop(input,{dataTransfer:{files:[photo],types:['Files']}});assert.equal(uploaded.length,2);
 const text=new Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(text,'clipboardData',{value:{files:[],items:[]}});input.dispatchEvent(text);assert.equal(text.defaultPrevented,false);
 ui.rerender(<ChatComposer draft="" onDraft={()=>{}} onSend={()=>{}} busy onFiles={files=>uploaded.push(files)}/>);
 fireEvent.drop(input,{dataTransfer:{files:[photo],types:['Files']}});assert.equal(uploaded.length,2);
 }finally{cleanup();await window.happyDOM.close();}
});
