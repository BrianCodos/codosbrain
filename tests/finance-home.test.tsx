import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { HomeView } from '../src/monymi/components/HomeView.tsx';
test('resumen financiero distingue cuentas e inversiones por moneda y ofrece contexto del presupuesto', () => {
 const html = renderToStaticMarkup(<HomeView debtRows={[]} summary={{debtMetrics:{totalOriginal:0,totalPaid:0,totalRemaining:0},debtCount:0,investmentCount:1,investmentCop:0,investmentUsd:12537.13,reminders:[]}} moneySources={[]} onChangeView={()=>{}} onOpenAddExpense={()=>{}} />);
 assert.match(html,/Tu universo financiero/);
 assert.match(html,/Saldo en cuentas/);
 assert.match(html,/Inversiones · USD/);
 assert.match(html,/Próximos pagos/);
});
