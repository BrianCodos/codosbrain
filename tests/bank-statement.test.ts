import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

test('extracto bancario conserva centavos, fecha, procedencia y evita cuentas duplicadas', () => {
  const store = openStore(':memory:');
  const input = { institution: 'bancolombia', name: 'Cuenta de prueba', last4: '1234', closingMinor: '123456',
    statementStart: '2025-10-01', statementEnd: '2025-12-31', sourceFile: 'extracto.pdf', sourceId: 'file-test', idempotencyKey: 'statement-test' };
  try {
    const account = store.finance.write('bank-statement', input);
    assert.equal(store.finance.write('bank-statement', input).id, account.id);
    assert.equal(store.finance.state().accounts[0].balanceMinor, '123456');
    assert.equal(store.finance.state().accounts[0].statementEnd, '2025-12-31');
    assert.throws(() => store.finance.write('bank-statement', { ...input, idempotencyKey: 'duplicate' }), /ya registrada/);
    store.finance.write('movements', { concept: 'Prueba', category: 'General', kind: 'expense', accountId: account.id, date: '2026-01-02', amountCop: '100', idempotencyKey: 'movement' });
    assert.equal(store.finance.state().accounts[0].balanceMinor, '113456');
    const edited = store.finance.write('edit-account', { id: account.id, version: 1, name: 'Renombrada', type: 'bank_account', balanceMinor: '113456', idempotencyKey: 'edit' });
    assert.equal(edited.statementClosingMinor, '123456');
    assert.equal(store.finance.state().accounts[0].balanceMinor, '113456');
    assert.equal(store.finance.state().movements.length, 1);
  } finally { store.close(); }
});
