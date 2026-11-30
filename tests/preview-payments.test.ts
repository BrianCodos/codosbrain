import test from 'node:test';
import assert from 'node:assert/strict';
import { previewPayments, upcomingPreviewPayments } from '../src/preview-payments.ts';
import { demoReminders } from '../src/reminder-demo.ts';

test('pagos de presentación comparten fecha, importe e identidad entre agenda y resúmenes', () => {
  const monthly = previewPayments('2026-12');
  assert.equal(monthly.length, 4);
  assert.equal(new Set(monthly.map(p => p.id)).size, 4);
  for (const payment of monthly) {
    assert.ok(payment.demo);
    assert.ok(BigInt(payment.amountCop!) > 0n);
    assert.deepEqual(demoReminders('2026-12').find(p => p.id === payment.id), payment);
  }
  const next = upcomingPreviewPayments('2026-11-30');
  assert.equal(next.length, 4);
  assert.deepEqual(next, monthly);
  assert.equal(upcomingPreviewPayments('2026-12-26')[0].start, '2027-01-03');
});
