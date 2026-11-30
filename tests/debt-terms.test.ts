import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
import { debtSchedule, validateDebtTerms } from '../shared/debt-terms.ts';

const terms = { loanType: 'personal', termMonths: 3, monthlyRatePercent: '1', monthlyFeeCop: '5', firstDueDate: '2026-12-31', reference: 'C-123', notes: 'Cuota mensual' };
test('cuotas exactas: interés sobre saldo, cuota fija y última cuota ajustada, fechas de fin de mes', () => {
  const schedule = debtSchedule('1000', terms);
  assert.deepEqual(schedule.map(r => r.dueDate), ['2026-12-31', '2027-01-31', '2027-02-28']);
  assert.deepEqual(schedule.map(r => [r.capitalCop, r.interestCop, r.totalCop, r.balanceCop]), [['330','10','345','670'],['333','7','345','337'],['337','3','345','0']]);
  assert.equal(debtSchedule('10', {...terms, monthlyRatePercent:'0', monthlyFeeCop:'0'})[2].balanceCop, '0');
  for (const invalid of [{termMonths:0}, {monthlyRatePercent:'-1'}, {monthlyFeeCop:'NaN'}, {firstDueDate:'2027-02-31'}]) assert.throws(()=>validateDebtTerms({...terms,...invalid},'2026-11-30'));
});
test('guardar deuda conserva condiciones y procedencia; reintento no duplica y no genera gastos', () => {
  const store = openStore(':memory:');
  try {
    const body={creditor:'Entidad',concept:'Crédito',principalCop:'1000',date:'2026-11-30',terms,sourceFile:'credito.txt',sourceHash:'a'.repeat(64),idempotencyKey:'debt-import'};
    const row=store.finance.write('debts',body);
    assert.deepEqual(row.terms,terms);
    assert.equal(row.sourceFile,'credito.txt');
    assert.equal(store.finance.write('debts',body).id,row.id);
    assert.throws(()=>store.finance.write('debts',{...body,idempotencyKey:'same-file-again'}),/archivo/);
    assert.equal(store.finance.state().debts.length,1);
    assert.equal(store.finance.state().movements.length,0);
    assert.throws(()=>store.finance.write('debts',{...body,terms:{...terms,firstDueDate:'2026-11-01'},idempotencyKey:'invalid'}));
    assert.equal(store.finance.state().debts.length,1);
  } finally {store.close();}
});
