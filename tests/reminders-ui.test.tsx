import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { eventsOnDay, eventsInMonth } from '../src/reminder-dates.ts';
import type { Reminder } from '../server/reminders.ts';

const event: Reminder = { id: 'test', source: 'local', title: 'Prueba local', notes: '', location: '', start: '2026-11-30', end: '2026-12-02', allDay: true, version: 1, archived: false, createdAt: '', updatedAt: '' };
test('agenda: días completos con fin exclusivo y horas de Bogotá aunque el navegador esté en otra zona', () => {
  assert.equal(eventsOnDay([event], '2026-12-01').length, 1);
  assert.equal(eventsOnDay([event], '2026-12-02').length, 0);
  const timed = { ...event, allDay: false, start: '2026-12-01T04:30:00Z', end: '2026-12-01T05:30:00Z' };
  assert.equal(eventsInMonth([timed], '2026-11').length, 1);
  assert.equal(eventsOnDay([timed], '2026-11-30').length, 1);
  assert.equal(eventsOnDay([timed], '2026-12-01').length, 1);
});

test('demo: ejemplos con tipos y colores; filtra sin escribir datos y permite salir', async () => {
  const window = new Window({ url: 'http://127.0.0.1:3030/' });
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'requestAnimationFrame', 'FormData', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: (window as any)[name] ?? window, configurable: true, writable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup, waitFor } = await import('@testing-library/react');
  const { Reminders } = await import('../src/reminders.tsx');
  let writes = 0;
  const api = async (_path: string, body?: unknown) => { if (body) writes++; return { events: [], google: { configured: false, connected: false } }; };
  try {
    const ui = render(<Reminders page="Agenda" api={api as any} initialMonth="2026-11" />);
    await waitFor(() => assert.ok(ui.getByRole('table', { name: 'Eventos' })));
    assert.equal(ui.queryByRole('button', { name: 'Ver 10 ejemplos' }), null);
    assert.doesNotMatch(ui.container.textContent ?? '', /demo|fictici|de ejemplo/i);
    assert.equal(Array.from(ui.container.querySelectorAll('tbody tr')).length, 12);
    const colors = Array.from(ui.container.querySelectorAll('tbody tr')).map(row => (row.querySelector('.ui-event-type') as HTMLElement).style.getPropertyValue('--event-color'));
    assert.equal(new Set(colors).size, 5);
    assert.ok(!ui.queryByRole('button', { name: 'Editar' }));
    fireEvent.click(ui.getByRole('button', { name: 'Cita médica' }));
    assert.equal(Array.from(ui.container.querySelectorAll('tbody tr')).length, 2);
    ui.rerender(<Reminders page="Pago de facturas" api={api as any} initialMonth="2026-11" />);
    assert.equal(Array.from(ui.container.querySelectorAll('tbody tr')).length, 4);
    assert.ok(ui.getByText('Pagar factura de internet'));
    fireEvent.click(ui.getByRole('button', { name: 'Calendario' }));
    const toolbar = ui.getByRole('group', { name: 'Herramientas de Pago de facturas' });
    assert.ok(toolbar.contains(ui.getByRole('button', { name: 'Tabla' })));
    assert.ok(toolbar.contains(ui.getByRole('button', { name: 'Calendario' })));
    assert.ok(toolbar.contains(ui.getByRole('button', { name: 'Actualizar agenda' })));
    assert.ok(ui.getByRole('button', { name: '2026-11-03, 1 eventos' }));
    assert.ok(ui.getByRole('button', { name: '2026-11-05, 0 eventos' }));
    ui.rerender(<Reminders page="Calendario" api={api as any} initialMonth="2026-11" />);
    assert.equal(ui.getByRole('button', { name: 'Cita médica' }).getAttribute('disabled'), null);
    assert.equal(ui.getAllByRole('article').length, 12);
    ui.rerender(<Reminders page="Pago de facturas" api={api as any} initialMonth="2026-11" />);
    ui.rerender(<Reminders page="Mis eventos" api={api as any} initialMonth="2026-11" />);
    assert.equal(ui.container.querySelectorAll('tbody tr:not(:has([colspan]))').length, 0);
    assert.ok(ui.getByText('No hay eventos en este mes.'));
    assert.equal(ui.queryByText('Pagar factura de internet'), null);
    assert.equal(writes, 0);
    ui.rerender(<Reminders page="Pago de facturas" api={api as any} initialMonth="2026-11" />);
    fireEvent.click(ui.getByRole('button', { name: 'Nuevo pago' }));
    fireEvent.change(ui.getByLabelText('Tipo de evento'), { target: { value: 'bill' } });
    assert.equal((ui.getByLabelText('Tipo de evento') as HTMLSelectElement).value, 'bill');
  } finally { cleanup(); await window.happyDOM.close(); }
});

test('UI: conserva formulario al fallar, confirma tras persistir y ofrece configuración Google', async () => {
  const window = new Window({ url: 'http://127.0.0.1:3030/' });
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'requestAnimationFrame', 'FormData', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: (window as any)[name] ?? window, configurable: true, writable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup, waitFor } = await import('@testing-library/react');
  const { Reminders } = await import('../src/reminders.tsx');
  let fail = true, saved: Reminder[] = [], calls = 0;
  const api = async (path: string, body?: any) => {
    if (path === '/reminders' && body) { calls++; if (fail) throw new Error('No se guardó'); saved = [{ ...event, ...body }]; return saved[0]; }
    if (path === '/reminders') return { events: saved, google: { configured: false, connected: false } };
    if (path.startsWith('/google/events')) return { events: [] };
    if (path === '/google/calendars') return { calendars: [] };
    throw new Error('Ruta inesperada: ' + path);
  };
  try {
    const ui = render(<Reminders page="Agenda" api={api as any} initialMonth="2026-11" />);
    await waitFor(() => assert.ok(ui.getByRole('table', { name: 'Eventos' })));
    assert.ok(!ui.queryByRole('heading', { name: 'Haz espacio para lo importante' }));
    assert.ok(!ui.queryByText('Google Calendar sin conectar'));
    const monthToolbar = ui.getByRole('group', { name: 'Navegación mensual' });
    assert.ok(monthToolbar.contains(ui.getByRole('button', { name: 'Crear evento' })));
    fireEvent.click(ui.getByRole('button', { name: 'Crear evento' }));
    fireEvent.change(ui.getByLabelText('Título'), { target: { value: 'Mi evento' } });
    fireEvent.click(ui.getByRole('button', { name: 'Guardar evento' }));
    await waitFor(() => assert.equal(calls, 1));
    await waitFor(() => assert.ok(ui.getByText('No se guardó')));
    assert.equal((ui.getByLabelText('Título') as HTMLInputElement).value, 'Mi evento');
    fail = false; fireEvent.click(ui.getByRole('button', { name: 'Guardar evento' }));
    await waitFor(() => assert.ok(ui.getByText('Evento guardado en CodosBrain.')));
    assert.ok(ui.getByText('Mi evento'));
    ui.rerender(<Reminders page="Configuración" api={api as any} initialMonth="2026-11" />);
    assert.ok(ui.getByLabelText('ID de cliente OAuth'));
    assert.ok(ui.getByText(/Aplicación de escritorio/));
    assert.equal(ui.queryByRole('button', { name: 'Conectar con Google' }), null);
  } finally { cleanup(); await window.happyDOM.close(); }
});

test('UI: distingue Google de eventos propios y mantiene los locales si Google falla', async () => {
  const window = new Window({ url: 'http://127.0.0.1:3030/' });
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'requestAnimationFrame', 'FormData', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: (window as any)[name] ?? window, configurable: true, writable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup, waitFor, within } = await import('@testing-library/react');
  const { Reminders } = await import('../src/reminders.tsx');
  let failGoogle = false;
  const api = async (path: string) => {
    if (path === '/reminders') return { events: [event], google: { configured: true, connected: true } };
    if (path === '/google/calendars') return { calendars: [{ id: 'primary', name: 'Principal', primary: true }] };
    if (path.startsWith('/google/events')) { if (failGoogle) throw new Error('Google no disponible'); return { events: [{ ...event, id: 'g1', title: 'Evento Google', source: 'google' }] }; }
    throw new Error('Ruta inesperada: ' + path);
  };
  try {
    const ui = render(<Reminders page="Agenda" api={api as any} initialMonth="2026-11" />);
    await waitFor(() => assert.ok(ui.getByText('Evento Google')));
    const google = ui.getByText('Evento Google').closest('tr')!;
    assert.equal(within(google).queryByRole('button', { name: 'Editar' }), null);
    assert.ok(ui.getByText('Prueba local'));
    fireEvent.click(ui.getByRole('button', { name: 'Google Calendar' }));
    assert.equal(ui.queryByText('Prueba local'), null);
    ui.rerender(<Reminders page="Mis eventos" api={api as any} initialMonth="2026-11" />);
    assert.ok(ui.getByText('Prueba local'));
    ui.rerender(<Reminders page="Agenda" api={api as any} initialMonth="2026-11" />);
    fireEvent.click(ui.getByRole('button', { name: 'Todos' }));
    failGoogle = true; fireEvent.click(ui.getByRole('button', { name: 'Actualizar agenda' }));
    await waitFor(() => assert.match(ui.getByRole('alert').textContent!, /Google no disponible/));
    assert.ok(ui.getByText('Prueba local'));
    assert.equal(ui.queryByText('Evento Google'), null);
  } finally { cleanup(); await window.happyDOM.close(); }
});

