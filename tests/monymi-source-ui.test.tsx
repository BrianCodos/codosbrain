import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('componente original: historial/tabla y fallo al guardar conserva el formulario sin anunciar éxito', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'requestAnimationFrame', 'FormData', 'sessionStorage']) {
    Object.defineProperty(globalThis, name, { value: (window as any)[name] ?? window, configurable: true, writable: true });
  }
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup, waitFor } = await import('@testing-library/react');
  const { MonymiWorkspace } = await import('../src/monymi-workspace.tsx');
  const data = { budgets: [{ id: 'b', name: 'Mes sintético', createdAt: '', version: 1, limitCop: '1000', start: '2026-10-01', end: '2026-10-31' }],
    categories: [{ id: 'c', createdAt: '', budgetId: 'b', name: 'Comida', group: 'Casa', allocatedCop: '200', version: 1 }],
    accounts: [], movements: [{ id: 'm', createdAt: '', version: 1, budgetId: 'b', category: 'Comida', concept: 'Compra de prueba', date: '2026-10-01', amountCop: '40', kind: 'expense' }] };
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async path => new Response(JSON.stringify(String(path).endsWith('/session') ? { token: 'synthetic' } : { error: 'Rechazado por prueba' }), { status: String(path).endsWith('/session') ? 200 : 400 });
  try {
    const ui = render(<MonymiWorkspace data={data} selectedBudget="b" onSelectBudget={() => {}} actions={{ busy: false, refresh: async () => {}, execute: work => work() }} />);
    assert.ok(ui.getByRole('heading', { name: 'Mes sintético', level: 2 }));
    assert.ok(ui.getByRole('button', { name: 'Opciones del presupuesto' }));
    const expand = ui.getAllByRole('button', { name: 'Expandir grupo Casa' })[0];
    fireEvent.click(expand);
    const progress = ui.getByRole('progressbar', { name: 'Ejecución de Casa' });
    assert.equal(progress.getAttribute('aria-valuenow'), '20');
    fireEvent.click(ui.getAllByRole('button', { name: 'Expandir categoría Comida' })[0]);
    assert.ok(ui.getByText('Compra de prueba'));
    fireEvent.click(ui.getByRole('button', { name: 'Historial' }));
    assert.ok(ui.getByText('Compra de prueba'));
    fireEvent.click(ui.getByRole('button', { name: 'Tabla' }));
    assert.ok(ui.getByText('Casa'));
    assert.ok(ui.getByLabelText('Nombre de categoría: Comida'));
    fireEvent.click(ui.getByRole('button', { name: '+ Gasto' }));
    fireEvent.change(ui.getByLabelText('Categoría'), { target: { value: 'c' } });
    fireEvent.change(ui.getByLabelText('Fecha del gasto'), { target: { value: '2026-10-02' } });
    fireEvent.change(ui.getByLabelText('Concepto'), { target: { value: 'No guardar' } });
    fireEvent.change(ui.getByLabelText('Monto'), { target: { value: '50' } });
    fireEvent.click(ui.getByRole('button', { name: 'Agregar Gasto' }));
    await waitFor(() => assert.ok(ui.getByText('Rechazado por prueba')));
    assert.equal((ui.getByLabelText('Concepto') as HTMLInputElement).value, 'No guardar');
    assert.equal(ui.queryByText('¡Gasto Registrado!'), null);
  } finally { globalThis.fetch = oldFetch; cleanup(); await window.happyDOM.close(); }
});
