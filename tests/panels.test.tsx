import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('paneles independientes: iconos, etiquetas, pantalla completa y restauración con Escape', async () => {
  const window = new Window({ url: 'http://127.0.0.1:3030/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'requestAnimationFrame', 'sessionStorage', 'localStorage']) Object.defineProperty(globalThis, name, { value: (window as any)[name] ?? window, configurable: true, writable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup, waitFor } = await import('@testing-library/react');
  const { App } = await import('../src/App.tsx');
  const original = globalThis.fetch;
  globalThis.fetch = (async input => new Response(JSON.stringify(String(input).endsWith('/finance') ? { budgets: [{id:'b',name:'Mes de prueba',createdAt:'2026-11-01',limitCop:'100',spentCop:'0',executedCop:'0',allocatedCop:'0',start:'2026-11-01',end:'2026-11-30'}], investments: [], accounts: [], debts: [], movements: [], categories: [] } : { memories: [], expenses: [], chat: [], totalCop:'0', events: [], google: {connected:false} }))) as typeof fetch;
  try {
    window.localStorage.setItem('codosbrain:panels:marfil:v1', JSON.stringify({ primary: false, context: false }));
    const ui = render(<App />);
    await waitFor(() => assert.ok(!ui.queryByRole('status',{name:'Cargando tu espacio…'})));
    const actions = ui.container.querySelector('.topbar-actions')!;
    assert.equal(actions.textContent?.includes('Actualizar datos'), false);
    assert.equal(actions.textContent?.includes('Local · sin IA'), false);
    const chatButton = ui.getByRole('button', { name: 'Conversación lateral' });
    assert.ok(chatButton.querySelector('svg'));
    assert.equal(actions.lastElementChild, chatButton);
    fireEvent.click(chatButton);
    assert.equal(ui.getByRole('complementary', { name: 'Panel de conversación' }).hidden, false);
    fireEvent.click(ui.getByRole('button', { name: 'Cerrar conversación' }));
    assert.equal(ui.queryByRole('button', { name:'Plegar menú principal' }),null);
    assert.ok(ui.getByRole('button',{name:'Violeta'}));
    assert.equal(ui.container.querySelector('.app-shell')?.getAttribute('data-primary-collapsed'),'false');
    const finance = ui.getByRole('button', { name: 'Mis finanzas' });
    assert.ok(finance.querySelector('svg'));
    fireEvent.mouseEnter(finance);
    assert.equal(ui.queryByRole('tooltip'),null);
    fireEvent.keyDown(finance, { key: 'Escape' });
    assert.equal(ui.queryByRole('tooltip'), null);
    fireEvent.click(finance);
    fireEvent.click(ui.getByRole('button', { name: 'Plegar menú contextual' }));
    const budgets=ui.getByRole('button', {name:'Presupuestos'});
    assert.ok(budgets.querySelector('svg'));fireEvent.mouseEnter(budgets);assert.equal(ui.getByRole('tooltip').textContent,'Presupuestos');fireEvent.keyDown(budgets,{key:'Escape'});assert.equal(ui.queryByRole('tooltip'),null);
    assert.ok(ui.getByRole('button',{name:'Mis tarjetas'}));
    fireEvent.click(ui.getByRole('button', { name: 'Pantalla completa' }));
    assert.equal(ui.container.querySelector('#primary-sidebar')?.hasAttribute('inert'), true);
    assert.equal(ui.container.querySelector('#context-sidebar')?.hasAttribute('inert'), true);
    fireEvent.keyDown(document, { key: 'Escape' });
    assert.equal(ui.queryByRole('button', { name: 'Expandir menú principal' }),null);
    assert.ok(ui.getByRole('button', { name: 'Expandir menú contextual' }));
    assert.equal(ui.container.querySelector('#primary-sidebar')?.hasAttribute('inert'), false);
    fireEvent.click(ui.getByRole('button', { name: 'Expandir menú contextual' }));
    fireEvent.click(ui.getByRole('button', { name: 'Presupuestos' }));
    assert.ok(ui.getByRole('navigation', { name: 'Tus presupuestos' }));
    fireEvent.click(ui.getByRole('button', { name: 'Cuentas' }));
    assert.equal(ui.queryByRole('navigation', { name: 'Tus presupuestos' }), null);
    assert.ok(ui.getByLabelText('Contexto de Cuentas'));
    ui.unmount();
    const again = render(<App />);
    assert.equal(again.queryByRole('button', { name: 'Expandir menú principal' }),null);
    assert.equal(again.queryByRole('button', { name: 'Plegar menú contextual' }),null);
    fireEvent.click(again.getByRole('button',{name:'Mis finanzas'}));
    assert.ok(again.getByRole('button',{name:'Plegar menú contextual'}));
  } finally { cleanup(); globalThis.fetch = original; await window.happyDOM.close(); }
});




