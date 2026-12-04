import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('suscripciones: formulario conserva datos ante fallo y filtros separan archivadas', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'FormData']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, waitFor, cleanup, act } = await import('@testing-library/react');
  const { Subscriptions } = await import('../src/subscriptions.tsx');
  const rows = [{ id: 'one', version: 1, createdAt: '', name: 'Plan activo', amountMinor: '1599', currency: 'USD', cycle: 'monthly', renewal: '2026-12-01', notes: '', archived: false },
    { id: 'two', version: 1, createdAt: '', name: 'Plan archivado', amountMinor: '0', currency: 'COP', cycle: 'yearly', renewal: '2026-12-02', notes: '', archived: true }];
  let attempts = 0; let body: any;
  const save = async (_operation: string, input: any) => { body = input; if (++attempts === 1) throw new Error('Sin conexión'); };
  try {
    const ui = render(<Subscriptions rows={rows} page="Activas" save={save} refresh={async () => {}} />);
    assert.ok(ui.getByRole('row', { name: /Plan activo/ }));
    assert.equal(ui.queryByText('Plan archivado'), null);
    fireEvent.click(ui.getByRole('button', { name: 'Nueva suscripción' }));
    fireEvent.change(ui.getByLabelText('Servicio'), { target: { value: 'Nuevo plan' } });
    fireEvent.change(ui.getByLabelText('Precio por cobro'), { target: { value: '12,99' } });
    fireEvent.change(ui.getByLabelText('Próximo vencimiento'), { target: { value: '2026-12-10' } });
    await act(async () => { fireEvent.submit(ui.getByRole('form', { name: 'Nueva suscripción' })); });
    await waitFor(() => assert.match(ui.getByRole('alert').textContent ?? '', /Sin conexión/));
    assert.equal((ui.getByLabelText('Servicio') as HTMLInputElement).value, 'Nuevo plan');
    await act(async () => { fireEvent.submit(ui.getByRole('form', { name: 'Nueva suscripción' })); });
    assert.equal(ui.queryByRole('form') === null, true);
    assert.equal(body.amount, '12,99');
    ui.rerender(<Subscriptions rows={rows} page="Archivadas" save={save} refresh={async () => {}} />);
    assert.ok(ui.getByRole('row', { name: /Plan archivado/ }));
    assert.equal(ui.queryByText('Plan activo'), null);
    fireEvent.click(ui.getByRole('button', { name: 'Restaurar Plan archivado' }));
    await waitFor(() => assert.equal(body.archived, false));
  } finally { cleanup(); await window.happyDOM.close(); }
});


