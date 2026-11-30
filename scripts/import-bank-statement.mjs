import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

const root = new URL('../', import.meta.url);
const payload = JSON.parse(readFileSync(new URL('data/bank-statements/bancolombia-import.json', root), 'utf8'));
const trial = openStore(':memory:');
try {
  trial.finance.write('bank-statement', payload);
  assert.equal(trial.finance.state().accounts[0].balanceMinor, payload.closingMinor);
} finally { trial.close(); }
if (process.argv.includes('--check')) { console.log('Extracto validado; centavos y fecha conservados.'); process.exit(0); }
const dbUrl = new URL('data/codosbrain.sqlite', root);
const backupUrl = new URL(`data/pre-bank-statement-${Date.now()}.sqlite`, root);
const db = new DatabaseSync(dbUrl);
try { db.prepare('VACUUM INTO ?').run(fileURLToPath(backupUrl)); } finally { db.close(); }
const store = openStore(fileURLToPath(dbUrl));
try {
  const before = store.finance.state();
  const result = store.finance.write('bank-statement', payload);
  const after = store.finance.state();
  for (const key of ['movements', 'budgets', 'categories', 'debts', 'payments', 'calendar', 'investments']) assert.deepEqual(after[key], before[key]);
  before.accounts.forEach(row => assert.deepEqual(after.accounts.find(item => item.id === row.id), row));
  assert.equal(after.accounts.find(row => row.id === result.id).balanceMinor, payload.closingMinor);
  console.log(JSON.stringify({ saved: true, institution: result.institution, statementEnd: result.statementEnd, backup: fileURLToPath(backupUrl) }));
} finally { store.close(); }
