import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BudgetBrowser } from '../src/budget-browser.tsx';

test('presupuestos: lista buscable con cifras exactas, selección y archivo fuera de activos', () => {
  const rows = [
    { id: 'b', name: 'Octubre', createdAt: '2026-10-01', version: 1, start: '2026-10-01', end: '2026-10-31', limitCop: '100', spentCop: '120' },
    { id: 'a', name: 'Anterior', archived: true, createdAt: '2026-09-01', version: 1, limitCop: '50', spentCop: '0' },
  ];
  const html = renderToStaticMarkup(createElement(BudgetBrowser, { budgets: rows, selected: 'b', busy: false, onSelect() {} }));
  assert.match(html, /Buscar presupuesto/);
  assert.match(html, /Octubre/);
  assert.match(html, /Excedido/);
  assert.match(html, /20 COP/);
  assert.match(html, /aria-pressed="true"/);
  assert.ok(!html.includes('Anterior'));
});
