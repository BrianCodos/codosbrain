import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('tabla compartida combina filtros, ordena importes exactos y conserva acciones por fila', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator'])
    Object.defineProperty(globalThis, name, { value: (window as any)[name] ?? window, configurable: true, writable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup, within } = await import('@testing-library/react');
  const { Table } = await import('../src/data-table.tsx');
  const rows = [{ id: '1', name: 'Médico', value: '9007199254740993', date: '2026-11-03' }, { id: '2', name: 'Mercado', value: '9007199254740992', date: '2026-11-10' }];
  let selected = '';
  try {
    const ui = render(<Table label="Prueba" data={rows} rowKey={row => row.id} summary={visible => <p>Selección: {visible.length}</p>} columns={[
      { key: 'name', header: 'Nombre', value: row => row.name, filter: 'text', render: row => row.name },
      { key: 'value', header: 'Valor', value: row => BigInt(row.value), filter: 'number', render: row => row.value },
      { key: 'date', header: 'Fecha', value: row => row.date, filter: 'date', render: row => row.date },
      { key: 'actions', header: 'Acciones', render: row => <button onClick={() => { selected = row.id; }}>Abrir {row.name}</button> },
    ]} />);
    fireEvent.click(ui.getByRole('button', { name: 'Ordenar por Valor' }));
    assert.match(ui.getAllByRole('row')[1].textContent!, /Mercado/);
    assert.equal(ui.getByRole('columnheader', { name: /Valor/ }).getAttribute('aria-sort'), 'ascending');
    fireEvent.click(ui.getByRole('button', { name: 'Filtrar columnas' }));
    fireEvent.change(ui.getByLabelText('Filtrar Nombre'), { target: { value: 'medico' } });
    assert.ok(ui.getByText('Médico'));
    assert.equal(ui.queryByText('Mercado'), null);
    assert.ok(ui.getByText('Selección: 1'));
    fireEvent.change(ui.getByLabelText('Valor mínimo'), { target: { value: '9007199254740994' } });
    assert.ok(ui.getByText('No hay resultados para estos filtros.'));
    fireEvent.click(ui.getByRole('button', { name: 'Limpiar filtros' }));
    fireEvent.change(ui.getByLabelText('Fecha desde'), { target: { value: '2026-11-05' } });
    fireEvent.click(within(ui.getByRole('table')).getByRole('button', { name: 'Abrir Mercado' }));
    assert.equal(selected, '2');
    assert.equal(ui.queryByText('Médico'), null);
  } finally { cleanup(); await window.happyDOM.close(); }
});
