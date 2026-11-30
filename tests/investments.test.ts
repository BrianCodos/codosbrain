import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

const snapshot = { idempotencyKey: 'capture', sourceKey: 'capture-2026-11-26', date: '2026-11-26', reportedTotalMinor: '12002',
  positions: [{ symbol: 'VOO', name: 'Vanguard S&P 500 ETF', quantity: '1.23456', totalValueMinor: '12000', displayedPnlMinor: '-100', displayedPnlPercent: '-1.00' }] };
test('captura fraccionaria: total exacto, procedencia, diferencia e importación idempotente', () => {
  const store = openStore(':memory:');
  try {
    const first = store.finance.write('investment-snapshot', snapshot);
    assert.deepEqual(store.finance.write('investment-snapshot', snapshot), first);
    const state = store.finance.state();
    assert.equal(state.investments.length, 1);
    assert.equal(state.investments[0].quantity, '1.23456');
    assert.equal(state.investments[0].costMinor, null);
    assert.equal(state.investments[0].snapshotDate, '2026-11-26');
    assert.equal(state.investmentTotals.find(r => r.currency === 'USD')?.valueMinor, '12000');
    assert.equal(first.differenceMinor, '2');
    assert.throws(() => store.finance.write('investment-snapshot', { ...snapshot, idempotencyKey: 'other' }), /importad/);
    assert.throws(() => store.finance.write('valuation', { id: state.investments[0].id, version: 1, valueMinor: '10', idempotencyKey: 'v' }), /captura/);
  } finally { store.close(); }
});
test('captura inválida se revierte íntegra y conserva posiciones manuales', () => {
  const store = openStore(':memory:');
  try {
    store.finance.write('investments', { idempotencyKey: 'manual', symbol: 'ABC', quantity: '2', currency: 'USD', costMinor: '100', valueMinor: '120' });
    assert.throws(() => store.finance.write('investment-snapshot', { ...snapshot, positions: [...snapshot.positions, { ...snapshot.positions[0], symbol: 'QQQM', quantity: 'NaN' }] }), /Cantidad/);
    assert.equal(store.finance.state().investments.length, 1);
    store.finance.write('investment-snapshot', snapshot);
    assert.equal(store.finance.state().investmentTotals.find(r => r.currency === 'USD')?.valueMinor, '12240');
  } finally { store.close(); }
});
test('resumen financiero usa cotización guardada sin alterar la captura ni inventar costo', () => {
  const store = openStore(':memory:');
  try {
    store.finance.write('investment-snapshot', snapshot);
    store.marketCache.write('VOO:1d', { symbol: 'VOO', price: '100.00', currency: 'USD', marketAt: '2026-11-25T21:00:00Z', fetchedAt: new Date().toISOString(), range: '1d', stale: false, source: 'Yahoo Finance', points: [], exchange: '', session: '', previousClose: null });
    const state = store.finance.state();
    assert.equal(state.investmentTotals.find(r => r.currency === 'USD')?.valueMinor, '12346');
    assert.equal(state.investments[0].totalValueMinor, '12000');
    assert.equal(state.investmentTotals.find(r => r.currency === 'USD')?.costComplete, false);
  } finally { store.close(); }
});
