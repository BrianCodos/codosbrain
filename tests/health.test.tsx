import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { sections } from '../src/navigation.tsx';
import { Reminders } from '../src/reminders.tsx';

test('Salud usa los registros de agenda por tipo explícito y guarda el examen con sus notas', async () => {
  assert.ok(sections.includes('Salud'));
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','sessionStorage']) {
    Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true });
  }
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, waitFor, cleanup } = await import('@testing-library/react');
  const base = { allDay: true, start: '2025-02-02', end: '2025-02-03', source: 'local', location: '', notes: '', archived: false };
  const events = [{ ...base, id: '1', kind: 'medical', title: 'Consulta anterior' }, { ...base, id: '2', kind: 'event', title: 'Examen de francés' }];
  const api = async (path: string, body?: any) => {
    assert.equal(path, '/reminders');
    if (body) events.push({ ...base, ...body, id: '3' });
    return { events, google: { connected: true } };
  };
  try {
    const ui = render(<Reminders page="Citas médicas" api={api as any}/>);
    await waitFor(() => assert.ok(ui.getByRole('article', { name: 'Consulta anterior' })));
    assert.equal(ui.queryByText('Examen de francés'), null);
    ui.rerender(<Reminders page="Exámenes" api={api as any}/>);
    assert.equal(ui.queryByText('Consulta anterior'), null);
    fireEvent.click(ui.getByRole('button', { name: 'Nuevo examen' }));
    fireEvent.change(ui.getByLabelText('Título'), { target: { value: 'Laboratorio' } });
    fireEvent.change(ui.getByLabelText('Notas y resultados'), { target: { value: 'Informe disponible' } });
    fireEvent.click(ui.getByRole('button', { name: 'Guardar examen' }));
    await waitFor(() => assert.ok(ui.getByRole('article', { name: 'Laboratorio' })));
    assert.equal(events.at(-1)?.kind, 'exam');
    assert.equal(events.at(-1)?.notes, 'Informe disponible');
    assert.equal(events.length, 3);
  } finally { cleanup(); await window.happyDOM.close(); }
});
