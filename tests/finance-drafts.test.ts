import test from 'node:test';
import assert from 'node:assert/strict';
import { FinanceDrafts } from '../src/finance-drafts.ts';

test('borradores financieros separados sobreviven cambio de presupuesto sin adoptar otra versión', () => {
  const drafts = new FinanceDrafts();
  drafts.put('budget:a', { name: 'Mi borrador' }, { id: 'a', version: 1 });
  drafts.put('budget:b', { name: 'Otro' }, { id: 'b', version: 1 });
  drafts.put('budget:a', { name: 'Continuación' }, { id: 'a', version: 2 });
  assert.deepEqual(drafts.read('budget:a'), { fields: { name: 'Continuación' }, extra: { id: 'a', version: 1 } });
  drafts.complete('budget:a');
  assert.equal(drafts.read('budget:a'), undefined);
  assert.equal(drafts.read('budget:b')?.fields.name, 'Otro');
});
