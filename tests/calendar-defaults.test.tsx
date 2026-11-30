import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('calendario muestra reales y ejemplos por defecto; pill Google filtra origen sin confundir tipos', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true, writable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.sessionStorage.setItem('codosbrain:reminder-demo', 'off');
  const { render, fireEvent, waitFor, cleanup, within, act } = await import('@testing-library/react');
  const { Reminders } = await import('../src/reminders.tsx');
  const event = { id: 'own', source: 'local', kind: 'medical', title: 'Cita propia', start: '2026-11-10', end: '2026-11-11', allDay: true, archived: false, notes: '', location: '' };
  let writes = 0, reads = 0;
  const api = async (path: string, body?: unknown) => {
    if (body) writes++;
    if (path === '/reminders') { reads++; return { events: [event], google: { configured: true, connected: true } }; }
    if (path === '/google/calendars') return { calendars: [] };
    return { events: [{ ...event, id: 'google', source: 'google', title: 'Cita Google' }] };
  };
  try {
    const ui = render(<Reminders page="Agenda" initialMonth="2026-11" api={api as any} />);
    await waitFor(() => assert.ok(ui.getByText('Cita Google')));
    assert.equal(ui.container.querySelectorAll('tbody tr').length, 14);
    assert.ok(ui.getByText('Cita propia'));
    assert.equal(ui.queryByLabelText('Mostrar'), null);
    assert.equal(ui.queryByRole('button', { name: 'Ver 10 ejemplos' }), null);
    assert.ok(ui.getByRole('button', { name: 'Actualizar agenda' }).querySelector('svg'));
    const pills = within(ui.getByRole('group', { name: 'Tipos de evento' }));
    fireEvent.click(pills.getByRole('button', { name: 'Google Calendar' }));
    assert.equal(ui.container.querySelectorAll('tbody tr').length, 1);
    assert.ok(ui.getByText('Cita Google'));
    fireEvent.click(pills.getByRole('button', { name: 'Recordatorio' }));
    assert.ok(ui.getByText('No hay eventos en este mes.'));
    fireEvent.click(pills.getByRole('button', { name: 'Cita médica' }));
    assert.ok(ui.getByText('Cita Google'));
    fireEvent.click(pills.getByRole('button', { name: 'Todos' }));
    assert.equal(ui.container.querySelectorAll('tbody tr').length, 14);
    assert.equal(ui.queryByRole('button', { name: 'Ocultar ejemplos' }), null);
    assert.doesNotMatch(ui.container.textContent ?? '', /demo|fictici|de ejemplo/i);
    await act(async () => { fireEvent.click(ui.getByRole('button', { name: 'Actualizar agenda' })); });
    assert.equal(reads, 2);
    ui.rerender(<Reminders page="Mis eventos" initialMonth="2026-11" api={api as any} />);
    assert.equal(ui.container.querySelectorAll('tbody tr').length, 1);
    assert.ok(ui.getByText('Cita propia'));
    assert.equal(writes, 0);
  } finally { cleanup(); await window.happyDOM.close(); }
});
