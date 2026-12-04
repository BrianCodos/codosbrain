import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';

test('mobile opens in chat, keeps drafts between app and chat, and moves usage into settings',async()=>{
 const window=new Window({url:'http://127.0.0.1:3030/',width:390,height:844});
 for(const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','requestAnimationFrame','sessionStorage','localStorage'])Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true,writable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');const original=globalThis.fetch;
 const messages:any[]=[];let sent=0;
 globalThis.fetch=(async (input,init)=>{if(String(input).endsWith('/chat')&&init?.method==='POST'){const body=JSON.parse(String(init.body));sent++;assert.ok(body.idempotencyKey);messages.push({id:'sent',text:body.text,reply:'Respuesta sintética de prueba',createdAt:new Date().toISOString()});return Response.json(messages[0]);}return Response.json(String(input).endsWith('/finance')?{budgets:[],investments:[],accounts:[],debts:[],movements:[],categories:[],cards:[],subscriptions:[]}:String(input).endsWith('/chat/context')?null:String(input).endsWith('/agent')?{configured:true,enabled:true,focus:'todo'}:{memories:[],expenses:[],chat:messages,totalCop:'0',events:[],google:{connected:false}});}) as typeof fetch;
 try{
  const {App}=await import('../src/App.tsx');const ui=render(<App/>);
  await waitFor(()=>assert.ok(ui.getByRole('button',{name:'Ir a la app'})));
  await waitFor(()=>assert.ok(ui.getByLabelText('Escribe a CodosBrain')));
  assert.ok(ui.container.querySelector('.chat-controls .chat-focus')?.textContent?.includes('general'));
  assert.ok(!ui.container.querySelector('.chat > .ui-badge'));
  assert.ok(!ui.queryByLabelText('Links recientes'));assert.ok(!ui.queryByLabelText('Consumo de API'));
  assert.ok(!ui.queryByRole('navigation',{name:'Navegación principal'}));
  fireEvent.change(ui.getByLabelText('Escribe a CodosBrain'),{target:{value:'Una idea pendiente'}});
  fireEvent.click(ui.getByRole('button',{name:'Ir a la app'}));
  assert.ok(ui.getByRole('heading',{name:'Tu semana, en orden.'}));
  assert.equal(ui.getAllByLabelText('Escribe a CodosBrain').length,1);
  const bottom=ui.getByRole('navigation',{name:'Navegación inferior'});
  fireEvent.click(bottom.querySelector('[aria-label="Resumen"]')!);
  assert.equal((ui.getByLabelText('Escribe a CodosBrain') as HTMLTextAreaElement).value,'Una idea pendiente');
  assert.ok(ui.getByRole('searchbox',{name:'Buscar sección'}));
  fireEvent.change(ui.getByRole('searchbox',{name:'Buscar sección'}),{target:{value:'Notas'}});
  fireEvent.click(ui.getByRole('button',{name:'Todas Notas'}));
  assert.equal(ui.getAllByLabelText('Escribe a CodosBrain').length,1);
  fireEvent.click(ui.getByRole('button',{name:'Volver al chat'}));
  assert.equal((ui.getByLabelText('Escribe a CodosBrain') as HTMLInputElement).value,'Una idea pendiente');
  fireEvent.click(ui.getByRole('button',{name:'Abrir menú'}));
  assert.ok(ui.getByRole('dialog',{name:'Navegación de la app'}));
  fireEvent.click(ui.getByRole('button',{name:/^Configuración$/}));
  assert.ok(ui.getByRole('dialog'));
  assert.equal(ui.getByRole('button',{name:/^Configuración$/}).getAttribute('aria-expanded'),'true');
  fireEvent.click(ui.getByRole('button',{name:'General'}));
  assert.ok(!ui.queryByRole('dialog'));assert.ok(ui.getByLabelText('Consumo de API'));
  fireEvent.click(ui.getByRole('button',{name:'Abrir menú'}));
  fireEvent.keyDown(ui.getByRole('dialog'),{key:'Escape'});
  await waitFor(()=>assert.ok(!ui.queryByRole('dialog')));
  assert.equal(document.activeElement?.getAttribute('aria-label'),'Abrir menú');
  const composer=ui.getByLabelText('Escribe a CodosBrain');
  fireEvent.submit(composer.closest('form')!);
  await waitFor(()=>assert.ok(ui.getByText('Respuesta sintética de prueba')));
  assert.equal(sent,1);assert.equal(messages[0].text,'Una idea pendiente');
  assert.equal((ui.getByLabelText('Escribe a CodosBrain') as HTMLTextAreaElement).value,'');
  assert.equal(ui.getByRole('button',{name:'Conversación'}).getAttribute('aria-current'),'page');
 }finally{cleanup();globalThis.fetch=original;await window.happyDOM.close();}
});

