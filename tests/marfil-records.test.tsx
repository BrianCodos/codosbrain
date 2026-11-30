import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('información: seleccionar y filtrar mantiene detalle y procedencia del registro visible', async () => {
  const window = new Window({ url: 'http://127.0.0.1:3030/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, waitFor, cleanup, within } = await import('@testing-library/react');
  const { Information } = await import('../src/information.tsx');
  const rows = ['Factura de prueba', 'Reserva de prueba'].map((subject, i) => ({ key:String(i), mail:{ subject, from:'demo@example.test', receivedAt:'2026-12-01', text:`Origen ${i}`, account:'demo@example.test', id:String(i) }, status:'review', reason:'Revisar', items:[], links:[], updatedAt:'1' }));
  try {
    const ui = render(<Information api={(async () => ({ rows })) as any} onOpen={() => {}} />);
    await waitFor(() => assert.ok(ui.getByRole('button', { name: 'Seleccionar Reserva de prueba' })));
    fireEvent.click(ui.getByRole('button', { name: 'Seleccionar Reserva de prueba' }));
    const detail = within(ui.getByRole('complementary', { name:'Detalle de información' }));
    assert.ok(detail.getByText('Origen 1'));
    fireEvent.change(ui.getByLabelText('Buscar información'), { target:{ value:'Factura' } });
    assert.ok(detail.getByText('Origen 0'));
    assert.equal(detail.queryByText('Origen 1'), null);
  } finally { cleanup(); await window.happyDOM.close(); }
});
