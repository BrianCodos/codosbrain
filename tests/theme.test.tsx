import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('tema: alterna tokens, recuerda selección y recupera una preferencia inválida', async () => {
  const window = new Window({ url:'http://127.0.0.1:3030/' });
  for (const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','localStorage']) Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
  const { render,fireEvent,cleanup }=await import('@testing-library/react');
  try {
    const { ThemeToggle, initializeTheme }=await import('../src/theme.tsx');
    window.localStorage.setItem('codosbrain:theme','invalid');
    initializeTheme();
    assert.equal(document.documentElement.dataset.theme,'light');
    const ui=render(<ThemeToggle />);
    fireEvent.click(ui.getByRole('button',{name:'Activar modo oscuro'}));
    assert.equal(document.documentElement.dataset.theme,'dark');
    assert.equal(window.localStorage.getItem('codosbrain:theme'),'dark');
    ui.unmount();
    const again=render(<ThemeToggle />);
    fireEvent.click(again.getByRole('button',{name:'Activar modo claro'}));
    assert.equal(document.documentElement.dataset.theme,'light');
    assert.equal(window.localStorage.getItem('codosbrain:theme'),'light');
  } finally {cleanup();await window.happyDOM.close();}
});
