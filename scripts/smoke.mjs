import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';

mkdirSync('.test-data', { recursive: true });
const database = join(mkdtempSync(resolve('.test-data/smoke-')), 'test.sqlite');
const port = '3032', origin = `http://127.0.0.1:${port}`;
let child;
async function start(dev = false) {
  let output = '';
  child = spawn(process.execPath, ['--experimental-strip-types', 'server/index.ts', ...(dev ? ['--dev'] : [])], {
    cwd: process.cwd(), env: { ...process.env, HOST: '127.0.0.1', PORT: port, CODOS_DB: database }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  child.stdout.on('data', data => { output += data; });
  child.stderr.on('data', data => { output += data; });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Arranque agotado: ' + output)), 15000);
    const listener = data => { if (String(data).includes('CodosBrain ·')) { clearTimeout(timer); resolve(); } };
    child.stdout.on('data', listener);
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('exit', code => { clearTimeout(timer); reject(new Error(`Arranque falló (${code}): ${output}`)); });
  });
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const exited = new Promise(resolve => child.once('exit', resolve)); child.kill(); await exited;
}
try {
  await start();
  const html = await (await fetch(origin)).text();
  assert.match(html, /CodosBrain/);
  const asset = html.match(/src="([^"]+\.js)"/)[1];
  assert.equal((await fetch(origin + asset)).status, 200);
  const state = () => fetch(origin + '/api/state').then(r => r.json());
  assert.deepEqual(await state(), { expenses: [], memories: [], chat: [], chatMemoryCount: 0, totalCop: '0' });
  const { token } = await (await fetch(origin + '/api/session')).json();
  const headers = { Origin: origin, 'Content-Type': 'application/json', 'X-CodosBrain-Token': token };
  const write = async (path, body, method = 'POST') => {
    const response = await fetch(origin + path, { method, headers, body: JSON.stringify(body) });
    assert.ok(response.ok, `${path}: ${response.status}`); return response.json();
  };
  const expense = { concept: 'Smoke sintético', amountCop: '12345', category: 'Pruebas', date: '2026-10-20', idempotencyKey: 'smoke1' };
  await write('/api/expenses', expense); await write('/api/expenses', expense);
  const memory = await write('/api/memories', { text: 'Memoria sintética', source: 'Smoke HTTP', idempotencyKey: 'memory1' });
  await write('/api/memories/' + memory.id, { text: 'Memoria corregida', source: 'Smoke HTTP editado', version: memory.version }, 'PATCH');
  const chat = await write('/api/chat', { text: '/gastos', idempotencyKey: 'chat1' });
  assert.match(chat.reply, /12345 COP/);
  const finance = () => fetch(origin + '/api/finance').then(r => r.json());
  const f = (operation, body) => write('/api/finance/' + operation, body);
  const account = await f('accounts', { name: 'Caja sintética', type: 'cash', initialCop: '10000', idempotencyKey: 'account' });
  const budget = await f('budgets', { name: 'Mes sintético', limitCop: '5000', start: '2026-10-01', end: '2026-10-31', idempotencyKey: 'budget' });
  const category = await f('categories', { budgetId: budget.id, name: 'Pruebas', allocatedCop: '4000', idempotencyKey: 'category' });
  await f('categories', { id: category.id, version: 1, budgetId: budget.id, name: 'Pruebas', allocatedCop: '4500', idempotencyKey: 'category-edit' });
  const movement = { kind: 'expense', concept: 'Gasto vinculado', amountCop: '1000', category: 'Pruebas', accountId: account.id, budgetId: budget.id, date: '2026-10-20', idempotencyKey: 'linked-expense' };
  await f('movements', movement);
  await f('movements', { ...movement, kind: 'income', budgetId: '', amountCop: '2000', idempotencyKey: 'income' });
  await f('movements', movement);
  const invalid = await fetch(origin + '/api/finance/movements', { method: 'POST', headers,
    body: JSON.stringify({ ...movement, accountId: 'foreign', idempotencyKey: 'invalid' }) });
  assert.equal(invalid.status, 400);
  await f('groups', { budgetId: budget.id, name: 'Grupo vacío', idempotencyKey: 'empty-group' });
  await f('category-status', { id: category.id, version: 2, completed: true, idempotencyKey: 'complete-category' });
  const copyPayload = { id: budget.id, version: 1, name: 'Mes siguiente', start: '2026-11-01', end: '2026-11-30', idempotencyKey: 'copy-budget' };
  const copy = await f('duplicate-budget', copyPayload);
  assert.equal((await f('duplicate-budget', copyPayload)).id, copy.id);
  const copiedState = await finance();
  assert.equal(copiedState.budgets.find(row => row.id === copy.id).spentCop, '0');
  assert.equal(copiedState.budgets.find(row => row.id === copy.id).executedCop, '0');
  assert.equal(copiedState.categories.find(row => row.budgetId === copy.id).completed, false);
  assert.ok(copiedState.groups.some(row => row.budgetId === copy.id && row.name === 'Grupo vacío'));
  const debt = await f('debts', { creditor: 'Prueba', concept: 'Capital', principalCop: '500', date: '2026-10-01', idempotencyKey: 'debt' });
  const payment = { debtId: debt.id, accountId: account.id, amountCop: '200', date: '2026-10-20', idempotencyKey: 'payment' };
  await Promise.all([f('payments', payment), f('payments', payment)]);
  await f('debt-text', { id: debt.id, version: 1, creditor: 'Prueba corregida', concept: 'Capital corregido', idempotencyKey: 'debt-text' });
  const reminder = await f('calendar', { concept: 'Vencimiento', amountCop: '300', date: '2026-10-31', idempotencyKey: 'calendar' });
  await f('attend', { id: reminder.id, version: 1, attended: true, idempotencyKey: 'attend' });
  const position = await f('investments', { symbol: 'MANUAL', quantity: '2', currency: 'USD', costMinor: '123', valueMinor: '150', idempotencyKey: 'investment-usd' });
  await f('valuation', { id: position.id, version: 1, valueMinor: '160', idempotencyKey: 'valuation' });
  await f('investments', { symbol: 'LOCAL', quantity: '3', currency: 'COP', costMinor: '100', valueMinor: '200', idempotencyKey: 'investment-cop' });
  const edited = await f('budgets', { id: budget.id, version: 1, name: 'Mes corregido', limitCop: '6000', start: '2026-10-01', end: '2026-10-31', idempotencyKey: 'budget-edit' });
  const archived = await f('archive', { id: budget.id, version: edited.version, archived: true, idempotencyKey: 'archive' });
  await f('archive', { id: budget.id, version: archived.version, archived: false, idempotencyKey: 'restore' });
  const beforeRestart = await finance();
  assert.equal(beforeRestart.accounts[0].balanceCop, '10800');
  assert.equal(beforeRestart.debts[0].remainingCop, '300');
  assert.equal(beforeRestart.movements.length, 4);
  assert.equal(beforeRestart.budgets[0].spentCop, '1000');
  assert.equal(beforeRestart.calendar[0].attended, true);
  assert.equal(beforeRestart.investmentTotals.find(row => row.currency === 'USD').valueMinor, '320');
  assert.equal(beforeRestart.investmentTotals.find(row => row.currency === 'COP').valueMinor, '600');
  assert.equal((await fetch(origin + '/api/finance/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 403);
  assert.equal((await fetch(origin + '/api/state', { headers: { Origin: 'https://example.invalid' } })).status, 403);
  await stop(); await start();
  const saved = await state();
  assert.equal(saved.expenses.length, 3); assert.equal(saved.totalCop, '13545');
  assert.equal(saved.memories[0].text, 'Memoria corregida'); assert.equal(saved.chat.length, 1);
  assert.deepEqual(await finance(), beforeRestart);
  const restartedToken = (await (await fetch(origin + '/api/session')).json()).token;
  const retry = await fetch(origin + '/api/finance/payments', { method: 'POST',
    headers: { ...headers, 'X-CodosBrain-Token': restartedToken }, body: JSON.stringify(payment) });
  assert.equal(retry.status, 201);
  assert.deepEqual(await finance(), beforeRestart);
  await stop(); await start(true);
  assert.match(await (await fetch(origin)).text(), /src\/main.tsx/);
  const source = await fetch(origin + '/src/main.tsx'); assert.equal(source.status, 200);
  assert.match(await source.text(), /createRoot/);
  console.log('SMOKE OK: build servido, assets 200, base vacía, gasto idempotente, memoria editada, chat, origen 403, persistencia tras reinicio y dev HTTP.');
  console.log('Base sintética conservada: ' + database);
  console.log('MONYMI SMOKE OK: cuentas, ingresos/gastos A B A, referencias 400, categorías/asignaciones, presupuesto editado, archivo/restauración, abono atómico idempotente, calendario sin débito, inversiones COP/USD y valoración, token 403, estado idéntico y retry tras reinicio.');
} finally { await stop(); }
