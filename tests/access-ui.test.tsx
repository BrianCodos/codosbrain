import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('login gates private content, recovers from invalid credentials and removes content on logout', async () => {
  const window = new Window({url:'http://localhost/'});
  for (const k of ['window','document','HTMLElement','Event','CustomEvent','MouseEvent','MutationObserver','navigator']) Object.defineProperty(globalThis,k,{value:(window as any)[k],configurable:true});
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
  const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
  const {AccessBoundary,LogoutButton}=await import('../src/access.tsx');
  const previous=globalThis.fetch;let loggedIn=false;
  globalThis.fetch=(async(url,options)=>{
    const path=String(url);
    if(path.endsWith('/access/login')) {
      if(JSON.parse(String(options?.body)).password !== 'valid passphrase') return new Response(JSON.stringify({error:'Contraseña incorrecta'}),{status:401});
      loggedIn=true;
    }
    if(path.endsWith('/access/logout')) loggedIn=false;
    return new Response(JSON.stringify({authenticationRequired:true,authenticated:loggedIn,...(loggedIn?{token:'test-token'}:{})}));
  }) as typeof fetch;
  try {
    const ui=render(<AccessBoundary><p>Contenido privado</p><LogoutButton/></AccessBoundary>);
    assert.ok(!ui.queryByText('Contenido privado'));
    await waitFor(()=>assert.ok(ui.getByLabelText('Contraseña')));
    fireEvent.change(ui.getByLabelText('Contraseña'),{target:{value:'wrong'}});
    fireEvent.click(ui.getByRole('button',{name:'Entrar'}));
    await waitFor(()=>assert.ok(ui.getByRole('alert')));
    assert.ok(!ui.queryByText('Contenido privado'));
    fireEvent.change(ui.getByLabelText('Contraseña'),{target:{value:'valid passphrase'}});
    fireEvent.click(ui.getByRole('button',{name:'Entrar'}));
    await waitFor(()=>assert.ok(ui.getByText('Contenido privado')));
    window.sessionStorage.setItem('codosbrain:pending:/chat', 'private draft');
    window.sessionStorage.setItem('codosbrain:pappy:pending:sample', 'private health data');
    window.sessionStorage.setItem('unrelated', 'keep');
    window.localStorage.setItem('codosbrain:theme', 'dark');
    fireEvent.click(ui.getByRole('button',{name:'Cerrar sesión'}));
    await waitFor(()=>assert.ok(!ui.queryByText('Contenido privado')));
    assert.equal(window.sessionStorage.getItem('codosbrain:pending:/chat'), null);
    assert.equal(window.sessionStorage.getItem('codosbrain:pappy:pending:sample'), null);
    assert.equal(window.sessionStorage.getItem('unrelated'), 'keep');
    assert.equal(window.localStorage.getItem('codosbrain:theme'), 'dark');
  } finally {cleanup();globalThis.fetch=previous;await window.happyDOM.close();}
});
