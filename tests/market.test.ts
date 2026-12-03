import test from 'node:test';
import assert from 'node:assert/strict';
import { MarketData } from '../server/market.ts';
import { positionValueMinor } from '../src/investment-model.ts';

const payload = (currency = 'USD') => ({ chart: { result: [{ meta: { symbol: 'VOO', currency, regularMarketPrice: 100.00, regularMarketTime: 1795640400, chartPreviousClose: 650, exchangeName: 'PCX' }, timestamp: [1780000000, 1795600000, 1795640400], indicators: { quote: [{ close: [500, null, 100.00] }] } }] } });
const cache = () => { const map = new Map<string, any>(); return { read: (key: string) => map.get(key), write: (key: string, value: any) => { map.set(key, value); } }; };
test('mercado: peticiones concurrentes comparten caché, filtra nulos y calcula fracciones exactas', async () => {
  let calls = 0;
  const market = new MarketData(cache(), async () => { calls++; return new Response(JSON.stringify(payload())); }, () => Date.parse('2026-11-26T12:00:00Z'));
  const [one, two] = await Promise.all([market.get('VOO', '1d'), market.get('VOO', '1d')]);
  assert.equal(calls, 1); assert.deepEqual(one, two); assert.equal(one.points.length, 2);
  assert.equal(positionValueMinor('1.23456', '100.00'), '12346');
  assert.equal(positionValueMinor('0.005', '1'), '1');
  assert.throws(() => positionValueMinor('NaN', '1'));
  await market.get('VOO', '1d'); assert.equal(calls, 1);
  await assert.rejects(market.get('../secret', '1d'));
  await assert.rejects(market.get('VOO', '2y'));
});
test('mercado: fallo conserva dato fechado, limita reintentos y nunca inventa precios', async () => {
  let now = Date.parse('2026-11-26T12:00:00Z'), calls = 0;
  const market = new MarketData(cache(), async () => { calls++; return calls === 1 ? new Response(JSON.stringify(payload())) : new Response('', { status: 429 }); }, () => now);
  const first = await market.get('VOO', '1d'); now += 301_000;
  const stale = await market.get('VOO', '1d');
  assert.equal(stale.stale, true); assert.equal(stale.fetchedAt, first.fetchedAt); assert.equal(stale.price, first.price);
  await market.get('VOO', '1d'); assert.equal(calls, 2);
  await assert.rejects(new MarketData(cache(), async () => new Response(JSON.stringify(payload('EUR')))).get('VOO', '1d'), /disponible/);
});
test('cinco meses: pide seis meses, recorta al inicio real del intervalo', async () => {
  let url = '';
  const market = new MarketData(cache(), async (input) => { url = String(input); return new Response(JSON.stringify(payload())); }, () => Date.parse('2026-11-26T12:00:00Z'));
  const result = await market.get('VOO', '5mo');
  assert.match(url, /range=6mo/); assert.equal(result.points.length, 1);
});

test('cierre diario usa previousClose y no el cierre del principio de un rango largo',async()=>{
 const body=payload();Object.assign(body.chart.result[0].meta,{previousClose:99,chartPreviousClose:80});
 const market=new MarketData(cache(),async()=>Response.json(body),()=>Date.parse('2026-11-26T12:00:00Z'));
 assert.equal((await market.get('VOO','1mo')).previousClose,99);
});
