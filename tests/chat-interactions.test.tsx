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
 const photos=Array.from({length:10},(_,i)=>new File(['image'],`foto-${i}.png`,{type:'image/png'}));
 assert.match(ui.getByText(/0 de 10 archivos/).textContent??'',/6 MB/);
 fireEvent.change(ui.getByLabelText('Adjuntar fotos o documentos'),{target:{files:photos}});
 assert.deepEqual(uploaded.pop()?.map(f=>f.name),photos.map(f=>f.name));
 fireEvent.paste(input,{clipboardData:{files:photos,items:[]}});
 assert.equal(uploaded.pop()?.length,10);
 fireEvent.drop(input,{dataTransfer:{files:photos,types:['Files']}});
 assert.equal(uploaded.pop()?.length,10);
 fireEvent.paste(input,{clipboardData:{files:[photo],items:[{kind:'file',getAsFile:()=>photo}]}});
 assert.equal(uploaded.length,1);assert.equal(uploaded[0][0].name,'foto.png');
 fireEvent.drop(input,{dataTransfer:{files:[photo],types:['Files']}});assert.equal(uploaded.length,2);
 const text=new Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(text,'clipboardData',{value:{files:[],items:[]}});input.dispatchEvent(text);assert.equal(text.defaultPrevented,false);
 ui.rerender(<ChatComposer draft="" onDraft={()=>{}} onSend={()=>{}} busy onFiles={files=>uploaded.push(files)}/>);
 fireEvent.drop(input,{dataTransfer:{files:[photo],types:['Files']}});assert.equal(uploaded.length,2);
 }finally{cleanup();await window.happyDOM.close();}
});
