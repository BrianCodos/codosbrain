import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('Pappy aparece en sidebar, crea familia local y conserva formulario ante error', async () => {
  const window = new Window({url:'http://127.0.0.1:3030'});
  for (const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','FormData','sessionStorage','localStorage','CustomEvent']) Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const {render,fireEvent,waitFor,cleanup} = await import('@testing-library/react');
  const {contextual,sections} = await import('../src/navigation.tsx');
  assert.ok(sections.includes('Pappy' as any));
  assert.ok(!(contextual as any).Pappy.includes('Chat'));
  const {PappyWorkspace} = await import('../src/pappy-workspace.tsx');
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => new Response(JSON.stringify(url.endsWith('/session') ? {token:'test'} : url.includes('/write') ? {error:'Disco no disponible'} : []), {status:url.includes('/write') ? 400 : 200})) as any;
  try {
    const ui = render(<PappyWorkspace page="Resumen" onNavigate={()=>{}} />);
    await waitFor(()=>assert.ok(ui.getByLabelText('Nombre de tu hija o hijo')));
    fireEvent.change(ui.getByLabelText('Nombre de tu hija o hijo'),{target:{value:'Perfil de prueba'}});
    fireEvent.change(ui.getByLabelText('Primer responsable'),{target:{value:'Papá'}});
    fireEvent.change(ui.getByLabelText('Segundo responsable'),{target:{value:'Mamá'}});
    fireEvent.submit(ui.getByRole('form',{name:'Crear perfil familiar'}));
    await waitFor(()=>assert.match(ui.getByRole('alert').textContent??'',/Disco no disponible/));
    assert.equal((ui.getByLabelText('Nombre de tu hija o hijo') as HTMLInputElement).value,'Perfil de prueba');
  } finally {globalThis.fetch=originalFetch;cleanup();await window.happyDOM.close();}
});

test('Pappy vacío no presenta recordatorios inventados y los controles de formulario envían',async()=>{
 const window=new Window({url:'http://127.0.0.1:3030'});
 for(const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','FormData','sessionStorage','localStorage','CustomEvent'])Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
 const {render,waitFor,cleanup,fireEvent}=await import('@testing-library/react');
 const {RemindersView}=await import('../src/pappy/components/RemindersView.tsx');
 const {PappyButton,PappyForm}=await import('../src/pappy/controls.tsx');
 const originalFetch=globalThis.fetch;globalThis.fetch=(async(url:string)=>new Response(url.includes('/record?')?'null':'[]')) as any;
 try {
  const ui=render(<RemindersView childId="empty" currentUser={{uid:'p'}}/>);
  await waitFor(()=>assert.ok(ui.getByText('No hay recordatorios')));
  assert.equal(ui.queryByText('Tarea de Matemáticas'),null);
  cleanup();let submitted=0;const form=render(<PappyForm onSubmit={()=>{submitted++;}}><PappyButton type="submit">Guardar prueba</PappyButton></PappyForm>);
  fireEvent.click(form.getByRole('button',{name:'Guardar prueba'}));
  await waitFor(()=>assert.equal(submitted,1));
 }finally{globalThis.fetch=originalFetch;cleanup();await window.happyDOM.close();}
});
