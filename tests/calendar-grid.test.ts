import test from 'node:test';
import assert from 'node:assert/strict';
import { getMonthGrid, dateKey } from '../src/calendar-grid.ts';
test('calendario de Monymi conserva semanas de lunes a domingo, bisiestos y cambio de año', () => {
  const leap = getMonthGrid(2024, 1).flat();
  assert.equal(leap.filter(day => day.isCurrentMonth).length, 29);
  assert.equal(leap[0].date.getDay(), 1);
  assert.equal(leap.at(-1)?.date.getDay(), 0);
  const january = getMonthGrid(2027, 0).flat();
  assert.equal(dateKey(january[0].date), '2026-12-28');
  assert.equal(dateKey(january.at(-1)!.date), '2027-01-31');
});
