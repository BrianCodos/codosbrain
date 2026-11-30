import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('finanzas abre facturas en calendario y conserva acceso a obligaciones sin duplicar datos', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, waitFor, cleanup } = await import('@testing-library/react');
  const { PaymentsWorkspace } = await import('../src/payments-workspace.tsx');
  const { bogotaDay, shiftDay } = await import('../src/reminder-dates.ts');
  let writes = 0;
  const api = async (_path: string, body?: unknown) => { if (body) writes++; return { google: { configured: false, connected: false }, events: [
    { id: 'existing-bill', title: 'Factura existente', source: 'local', kind: 'bill', start: bogotaDay(), end: shiftDay(bogotaDay(), 1), allDay: true, archived: false, notes: '', location: '' },
    { id: 'other-event', title: 'Evento personal', source: 'local', kind: 'event', start: bogotaDay(), end: shiftDay(bogotaDay(), 1), allDay: true, archived: false, notes: '', location: '' },
  ] }; };
  try {
    const ui = render(<PaymentsWorkspace api={api as any} renderObligations={controls => <>{controls}<p>Obligación conservada</p></>} />);
    await waitFor(() => assert.ok(ui.getByRole('article', { name: 'Factura existente' })));
    assert.ok(ui.getByRole('region', { name: 'Calendario mensual' }));
    fireEvent.click(ui.getByRole('button', { name: 'Tabla' }));
    assert.ok(ui.getByRole('table', { name: 'Pagos de facturas' }));
    assert.ok(ui.getByRole('row', { name: /Factura existente/ }));
    assert.equal(ui.queryByText('Evento personal'), null);
    assert.equal(ui.getByRole('button', { name: 'Facturas' }).getAttribute('aria-pressed'), 'true');
    fireEvent.click(ui.getByRole('button', { name: 'Obligaciones' }));
    assert.ok(ui.getByText('Obligación conservada'));
    fireEvent.click(ui.getByRole('button', { name: 'Facturas' }));
    await waitFor(() => assert.ok(ui.getByRole('article', { name: 'Factura existente' })));
    assert.equal(writes, 0);
  } finally { cleanup(); await window.happyDOM.close(); }
});
