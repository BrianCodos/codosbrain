import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('pills combinan tipos y el botón de día abre creación en la columna con su fecha', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'FormData', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true, writable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, waitFor, cleanup, within, act } = await import('@testing-library/react');
  const { Reminders } = await import('../src/reminders.tsx');
  let writes = 0;
  let saved: any[] = [];
  const api = async (_path: string, body?: any) => { if (body) { writes++; saved = [{ ...body, id: 'new', source: 'local', archived: false, version: 1 }]; return saved[0]; } return { events: saved, google: { configured: false, connected: false } }; };
  try {
    const ui = render(<Reminders page="Calendario" initialMonth="2026-11" api={api as any} />);
    await waitFor(() => assert.equal(ui.getAllByRole('article').length, 12));
    const filters = within(ui.getByRole('group', { name: 'Tipos de evento' }));
    fireEvent.click(filters.getByRole('button', { name: 'Recordatorio' }));
    fireEvent.click(filters.getByRole('button', { name: 'Cita médica' }));
    assert.equal(ui.getAllByRole('article').length, 4);
    assert.equal(filters.getByRole('button', { name: 'Recordatorio' }).getAttribute('aria-pressed'), 'true');
    fireEvent.click(filters.getByRole('button', { name: 'Recordatorio' }));
    assert.equal(ui.getAllByRole('article').length, 2);
    fireEvent.click(filters.getByRole('button', { name: 'Todos' }));
    assert.equal(ui.getAllByRole('article').length, 12);
    fireEvent.click(ui.getByRole('button', { name: 'Crear evento el 2026-11-10' }));
    assert.equal((ui.getByLabelText('Inicio') as HTMLInputElement).value, '2026-11-10T09:00');
    assert.equal((ui.getByLabelText('Fin') as HTMLInputElement).value, '2026-11-10T10:00');
    assert.ok(ui.getByLabelText('Título').closest('.ui-calendar-main'));
    assert.equal(ui.queryByRole('dialog'), null);
    assert.equal(ui.container.querySelectorAll('button button').length, 0);
    fireEvent.click(ui.getByRole('button', { name: 'Cancelar' }));
    assert.equal(ui.getByRole('button', { name: '2026-11-10, 0 eventos' }).getAttribute('aria-pressed'), 'true');
    assert.equal(writes, 0);
    fireEvent.click(ui.getByRole('button', { name: 'Crear evento el 2026-11-10' }));
    fireEvent.change(ui.getByLabelText('Título'), { target: { value: 'Evento desde el día' } });
    await act(async () => { fireEvent.click(ui.getByRole('button', { name: 'Guardar evento' })); });
    assert.equal(writes, 1);
    assert.equal(saved[0].start, '2026-11-10T09:00:00-05:00');
    assert.ok(ui.getByRole('article', { name: 'Evento desde el día' }));
  } finally { cleanup(); await window.happyDOM.close(); }
});

