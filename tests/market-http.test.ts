import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { openStore } from '../server/store.ts';
import { createApp } from '../server/app.ts';
import { MarketData } from '../server/market.ts';

test('mercado HTTP limita símbolos al portafolio y solo transmite símbolo/rango/intervalo', async () => {
  const store = openStore(':memory:');
  store.finance.write('investment-snapshot', { idempotencyKey: 's', sourceKey: 's', date: '2026-11-26', reportedTotalMinor: '50000', positions: [{ symbol: 'VOO', name: 'Prueba', quantity: '2.5', totalValueMinor: '50000', displayedPnlMinor: '-100', displayedPnlPercent: '-1' }] });
  const urls: string[] = [];
  const market = new MarketData(store.marketCache, async input => {
    urls.push(String(input));
    return new Response(JSON.stringify({ chart: { result: [{ meta: { symbol: 'VOO', currency: 'USD', regularMarketPrice: 200, regularMarketTime: 1795640400 }, timestamp: [1795640400], indicators: { quote: [{ close: [200] }] } }] } }));
  });
  const server = createServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  server.on('request', createApp(store, { origin, market }));
  try {
    assert.equal((await fetch(origin + '/api/market/AAPL?range=1d')).status, 400);
    assert.equal((await fetch(origin + '/api/market/VOO?range=invalid')).status, 400);
    assert.equal((await fetch(origin + '/api/market/quotes', { headers: { Origin: 'https://other.example' } })).status, 403);
    assert.equal(urls.length, 0);
    const response = await fetch(origin + '/api/market/quotes');
    assert.equal(response.status, 200);
    assert.equal((await response.json()).quotes[0].data.price, '200');
    assert.equal(urls[0], 'https://query1.finance.yahoo.com/v8/finance/chart/VOO?range=1d&interval=5m');
    assert.equal((await fetch(origin + '/api/market/VOO?range=1d')).status, 200);
    assert.equal(urls.length, 1);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); store.close(); }
});
