import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('resumen compacto: presupuesto seleccionable, cuatro pagos y tres controles de privacidad', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','localStorage']) Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  const { HomeView } = await import('../src/monymi/components/HomeView.tsx');
  const budget = { id:'one', name:'Noviembre', totalBudget:1000, categories:[{id:'food',name:'Comida',allocatedAmount:1000,color:'var(--color-primary)'}], expenses:[{id:'e',amount:250,description:'Compra',date:'2026-11-26',categoryId:'food'}] };
  let selected = '', destination = '';
  try {
    const ui = render(<HomeView debtRows={[]} budgets={[budget,{...budget,id:'two',name:'Diciembre'}]} activeBudget={budget} onSelectBudget={id => { selected=id; }}
      summary={{debtMetrics:{totalOriginal:0,totalPaid:0,totalRemaining:0},debtCount:0,investmentCount:0,investmentCop:0,investmentUsd:0,reminders:[]}}
      moneySources={[]} onChangeView={view => { destination=view; }} onOpenAddExpense={()=>{}}
      movements={[{id:'m',concept:'Gasolina',date:'2026-11-26',amountCop:'155000',kind:'expense'}]} />);
    assert.equal(ui.getAllByRole('button', { name: /^Ocultar / }).length, 3);
    assert.equal(ui.getByRole('progressbar', { name:'Ejecución por categorías' }).getAttribute('aria-valuenow'), '25');
    fireEvent.change(ui.getByLabelText('Presupuesto'), {target:{value:'two'}});
    assert.equal(selected,'two');
    assert.ok(ui.getByRole('list', {name:'Próximos pagos'}));
    assert.equal(ui.getByRole('list', {name:'Próximos pagos'}).children.length,4);
    fireEvent.click(ui.getByRole('button',{name:'Abrir calendario de pagos'}));
    assert.equal(destination,'payment-calendar');
    const row = ui.getByText('Gasolina').closest('li')!;
    assert.equal(row.querySelector('time')?.getAttribute('datetime'),'2026-11-26');
    assert.match(row.textContent!,/155.000/);
  } finally {cleanup();await window.happyDOM.close();}
});
