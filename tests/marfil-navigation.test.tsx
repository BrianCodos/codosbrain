import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('búsqueda del shell navega con teclado y no inventa resultados de datos personales', async () => {
  const window = new Window({ url: 'http://127.0.0.1:3030/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  try {
    const { NavigationSearch } = await import('../src/app-header.tsx');
    const destinations: string[][] = [];
    const ui = render(<NavigationSearch onNavigate={(section, page) => destinations.push([section, page])} />);
    const field = ui.getByRole('searchbox', { name: 'Buscar sección' });
    fireEvent.change(field, { target: { value: 'inversiones' } });
    fireEvent.submit(field.closest('form')!);
    assert.deepEqual(destinations, [['Mis finanzas', 'Inversiones']]);
    fireEvent.change(field, { target: { value: 'memoria' } });
    fireEvent.submit(field.closest('form')!);
    assert.deepEqual(destinations[1], ['Configuración', 'Memoria']);
    fireEvent.change(field, { target: { value: 'ninguna-sección' } });
    assert.ok(ui.getByText('No hay secciones con ese nombre.'));
  } finally { cleanup(); await window.happyDOM.close(); }
});
