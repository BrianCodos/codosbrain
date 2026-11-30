import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

test('calendario Monymi conserva categoría/hora, edita y atiende sin crear un pago', () => {
  const s = openStore(':memory:');
  try {
    const f = s.finance;
    const category = f.write('calendar-category', { name: 'Hogar', color: '#898be6', idempotencyKey: 'c' });
    const entry = f.write('calendar-entry', { concept: 'Servicios', date: '2026-10-03', time: '08:00', amountCop: '50', categoryId: category.id, isPayment: true, attended: false, idempotencyKey: 'e' });
    f.write('calendar-entry', { id: entry.id, version: 1, concept: 'Servicios', date: '2026-10-04', time: '09:00', amountCop: '50', categoryId: category.id, isPayment: true, attended: true, idempotencyKey: 'edit' });
    assert.equal(f.state().calendar[0].attended, true);
    assert.equal(f.state().calendar[0].categoryId, category.id);
    assert.equal(f.state().calendar[0].time, '09:00');
    assert.equal(f.state().movements.length, 0);
    assert.throws(() => f.write('calendar-entry', { concept: 'Ajeno', date: '2026-10-04', amountCop: '5', time: '09:00', categoryId: 'foreign', isPayment: true, attended: false, idempotencyKey: 'bad' }), /Categoría/);
    assert.equal(f.state().calendar.length, 1);
  } finally { s.close(); }
});
