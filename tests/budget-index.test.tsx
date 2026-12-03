import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('presupuestos abre tabla, filtra, selecciona y ofrece creación sin inventar cifras', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'requestAnimationFrame', 'FormData', 'sessionStorage']) {
    Object.defineProperty(globalThis, name, { value: (window as any)[name] ?? window, configurable: true, writable: true });
  }
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  const { BudgetIndex } = await import('../src/budget-index.tsx');
  const base = { createdAt: '2026-11-01', version: 1, limitCop: '1000', allocatedCop: '800', spentCop: '100', executedCop: '400', start: '2026-11-01', end: '2026-11-30' };
  let selected = '';
  try {
    const ui = render(<BudgetIndex budgets={[{ ...base, id: 'b', name: 'Mes real guardado', source: 'Monymi' }, { ...base, id: 'archived', name: 'Archivado', archived: true }]}
      onSelect={id => { selected = id; }} actions={{ busy: false, refresh: async () => {}, execute: work => work() }} />);
    assert.ok(ui.getByRole('table', { name: 'Presupuestos' }));
    assert.equal(ui.queryByText('Archivado'), null);
    assert.ok(ui.getByText('600 COP'));
    assert.equal(ui.queryByText('Importado de Monymi'), null);
    assert.ok(ui.getByRole('columnheader', { name: 'Acciones' }));
    assert.ok(ui.getByRole('button',{name:'Compartir Mes real guardado'}));
    fireEvent.click(ui.getByRole('button',{name:'Borrar Mes real guardado'}));
    assert.ok(ui.getByText(/Podrás recuperarlo desde Archivados/));
    fireEvent.click(ui.getByRole('button',{name:'Cancelar'}));
    fireEvent.click(ui.getByRole('button',{name:'Duplicar Mes real guardado'}));
    assert.equal((ui.getByLabelText('Nombre') as HTMLInputElement).value,'Mes real guardado · copia');
    assert.ok(ui.getByText(/Sin copiar gastos/));
    fireEvent.click(ui.getByRole('button',{name:'Volver a la lista'}));
    fireEvent.click(ui.getByRole('button', { name: 'Editar Mes real guardado' }));
    assert.equal((ui.getByLabelText('Nombre') as HTMLInputElement).value, 'Mes real guardado');
    fireEvent.click(ui.getByRole('button', { name: 'Volver a la lista' }));
    fireEvent.click(ui.getByRole('button', { name: 'Abrir Mes real guardado' }));
    assert.equal(selected, 'b');
    fireEvent.change(ui.getByLabelText('Buscar presupuesto'), { target: { value: 'Sin coincidencias' } });
    assert.ok(ui.getByText('No hay presupuestos con ese nombre.'));
    fireEvent.click(ui.getByRole('button', { name: 'Nuevo presupuesto' }));
    assert.ok(ui.getByLabelText('Inicio'));
    fireEvent.click(ui.getByRole('button', { name: 'Volver a la lista' }));
    assert.ok(ui.getByRole('table', { name: 'Presupuestos' }));
  } finally { cleanup(); await window.happyDOM.close(); }
});
