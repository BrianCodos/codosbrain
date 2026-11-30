import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('flujo Monymi: presupuesto seleccionado, vistas, grupos y gasto con categoría seleccionada', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'requestAnimationFrame', 'FormData', 'sessionStorage']) {
    Object.defineProperty(globalThis, name, { value: (window as any)[name] ?? window, configurable: true, writable: true });
  }
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  const { BudgetWorkspace } = await import('../src/budget-workspace.tsx');
  const data = { budgets: [{ id: 'b', name: 'Mes de prueba', createdAt: '', version: 1, limitCop: '1000', spentCop: '40', executedCop: '40', allocatedCop: '200', start: '2026-10-01', end: '2026-10-31' }],
    categories: [{ id: 'c', createdAt: '', budgetId: 'b', name: 'Comida', group: 'Casa', allocatedCop: '200', spentCop: '40', executedCop: '40', version: 1 }],
    accounts: [], movements: [{ id: 'm', createdAt: '', version: 1, budgetId: 'b', category: 'Comida', concept: 'Compra de prueba', date: '2026-10-01', amountCop: '40', kind: 'expense' }] };
  try {
    const ui = render(<BudgetWorkspace data={data} selectedId="b" onSelect={() => {}} busy={false} refresh={async () => {}} execute={async (work: () => Promise<void>) => work()} onArchive={() => {}} />);
    assert.ok(ui.getByRole('heading', { name: 'Mes de prueba' }));
    fireEvent.click(ui.getByRole('button', { name: 'Historial' }));
    assert.ok(ui.getByRole('cell', { name: 'Compra de prueba' }));
    fireEvent.click(ui.getByRole('button', { name: 'Tabla' }));
    assert.ok(ui.getByRole('columnheader', { name: 'Asignado' }));
    fireEvent.click(ui.getByRole('button', { name: 'Gráfica' }));
    assert.ok(ui.getByRole('img', { name: 'Asignación por grupo' }));
    fireEvent.click(ui.getByRole('button', { name: '+ Gasto' }));
    assert.equal((ui.getByLabelText('Categoría') as HTMLSelectElement).options[1].text, 'Comida');
    fireEvent.change(ui.getByLabelText('Concepto'), { target: { value: 'Borrador conservado' } });
    fireEvent.click(ui.getByRole('button', { name: 'Volver al presupuesto' }));
    fireEvent.click(ui.getByRole('button', { name: '+ Gasto' }));
    assert.equal((ui.getByLabelText('Concepto') as HTMLInputElement).value, 'Borrador conservado');
  } finally { cleanup(); await window.happyDOM.close(); }
});


