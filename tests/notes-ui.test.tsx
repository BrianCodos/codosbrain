import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
test('notes library saves text, renders media, filters and archives persisted notes',async()=>{
 const window=new Window({url:'http://127.0.0.1:3030/'});for(const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','sessionStorage'])Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');const original=globalThis.fetch;
 let rows:any[]=[{id:'audio',title:'Idea hablada',text:'Proyecto',fileIds:['a'],files:[{id:'a',name:'voz.ogg',mimeType:'audio/ogg',size:12}],source:'Telegram',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),version:1,archived:false}];
 globalThis.fetch=async(url,init)=>{const path=String(url),body=JSON.parse(String(init?.body??'{}'));if(path.endsWith('/session'))return Response.json({token:'test'});if(init?.method==='POST'){assert.ok(body.idempotencyKey);rows.push({...body,id:'new',files:[],source:'Web',createdAt:new Date().toISOString(),version:1,archived:false});return Response.json(rows.at(-1));}if(init?.method==='PATCH'){rows=rows.map(r=>r.id===path.split('/').at(-1)?{...r,...body,version:r.version+1}:r);return Response.json(rows.find(r=>r.id===path.split('/').at(-1)));}return Response.json(rows);};
 try{
  const {Notes}=await import('../src/notes.tsx');const {sections,contextual}=await import('../src/navigation.tsx');assert.ok(sections.includes('Notas'));assert.ok(contextual.Notas.includes('Audio'));
  const ui=render(<Notes page="Todas" revision={0} onChat={()=>{}}/>);
  await waitFor(()=>assert.ok(ui.getByText('Idea hablada')));assert.ok(ui.getByLabelText('Escuchar voz.ogg'));
  fireEvent.click(ui.getByRole('button',{name:'Lista'}));assert.ok(ui.getByRole('table',{name:'Notas'}));fireEvent.click(ui.getByRole('button',{name:'Ver Idea hablada'}));assert.ok(ui.getByRole('button',{name:'Compartir'}));
  ui.rerender(<Notes page="Imágenes" revision={0} onChat={()=>{}}/>);
  assert.equal(ui.queryByText('Idea hablada'),null);
  assert.ok(ui.getByRole('button',{name:'Nueva nota'}));
  ui.rerender(<Notes page="Todas" revision={0} onChat={()=>{}}/>);
  fireEvent.click(ui.getByRole('button',{name:'Tarjetas'}));fireEvent.click(ui.getByRole('button',{name:'Nueva nota'}));fireEvent.change(ui.getByLabelText('Título'),{target:{value:'Idea escrita'}});const editor=ui.getByRole('textbox',{name:'Texto'});editor.textContent='Preparar proyecto';fireEvent.input(editor);fireEvent.change(ui.getByLabelText('Alineación'),{target:{value:'justify'}});fireEvent.click(ui.getByRole('button',{name:'Guardar nota'}));
  await waitFor(()=>assert.ok(ui.getByText('Idea escrita')));assert.equal(rows.length,2);assert.equal(rows[1].format.align,'justify');
  fireEvent.change(ui.getByRole('searchbox'),{target:{value:'hablada'}});assert.ok(!ui.queryByText('Idea escrita'));
  fireEvent.click(ui.getByRole('button',{name:'Archivar'}));await waitFor(()=>assert.ok(!ui.queryByText('Idea hablada')));assert.equal(rows[0].archived,true);
 }finally{globalThis.fetch=original;cleanup();await window.happyDOM.close();}
});
