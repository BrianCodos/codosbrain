import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
test('chat offers files, commands and compaction without introductory text; resize persists',async()=>{
 const window=new Window({url:'http://127.0.0.1:3030/'});for(const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator'])Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,cleanup}=await import('@testing-library/react');
 try {
  const {Chat}=await import('../src/chat.tsx');let compacted=0,draft='';
  const ui=render(<Chat entries={[]} draft="" onDraft={v=>draft=v} onSend={()=>{}} busy={false} onCompact={()=>compacted++} onFiles={()=>{}}/>);
  assert.equal(ui.queryByText('Conversemos con tus datos'),null);assert.equal(ui.queryByText('Consulta, analiza y gestiona tu información desde aquí.'),null);
  assert.ok(ui.queryByText('Escribe a CodosBrain')===null);assert.ok(ui.getByRole('textbox',{name:'Escribe a CodosBrain'}));
  fireEvent.click(ui.getByText('Comandos'));fireEvent.click(ui.getByRole('button',{name:'/finanzas'}));assert.equal(draft,'/finanzas');
  fireEvent.click(ui.getByRole('button',{name:'Compactar chat'}));assert.equal(compacted,1);assert.ok(ui.getByLabelText('Adjuntar fotos o documentos'));
  ui.unmount();
  const {useChatWidth,ChatResizeHandle}=await import('../src/chat-resize.tsx');
  function Harness(){const resize=useChatWidth();return <ChatResizeHandle resize={resize}/>;}
  const panel=render(<Harness/>);const handle=panel.getByRole('separator',{name:'Ajustar ancho de conversación'});const before=Number(handle.getAttribute('aria-valuenow'));
  fireEvent.keyDown(handle,{key:'ArrowLeft'});assert.equal(Number(handle.getAttribute('aria-valuenow')),before+32);
  panel.unmount();assert.equal(Number(render(<Harness/>).getByRole('separator').getAttribute('aria-valuenow')),before+32);
 }finally{cleanup();await window.happyDOM.close();}
});
