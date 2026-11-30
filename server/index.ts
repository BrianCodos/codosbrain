import express from 'express';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore } from './store.ts';
import { createApp, validateBinding } from './app.ts';
import { MarketData } from './market.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const host = validateBinding(process.env.HOST);
const port = Number(process.env.PORT ?? 3030);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Puerto inválido (1024–65535).');
const dbPath = resolve(root, process.env.CODOS_DB ?? 'data/codosbrain.sqlite');
const location = relative(root, dbPath);
if (location.startsWith('..') || isAbsolute(location)) throw new Error('La base debe permanecer dentro del workspace.');
mkdirSync(dirname(dbPath), { recursive: true });
const store = openStore(dbPath);
const origin = `http://${host}:${port}`;
const market = new MarketData(store.marketCache);
const app = createApp(store, { origin, market });
const processor = app.locals.mailProcessor;
const mailTimer = setInterval(() => { void processor.run(); }, 300_000);
mailTimer.unref();
let marketRunning = false;
async function refreshMarkets() {
  if (marketRunning) return;
  marketRunning = true;
  try {
    const symbols = [...new Set(store.finance.state().investments.filter(row => row.marketEnabled).map(row => row.symbol as string))];
    await Promise.allSettled(symbols.map(symbol => market.get(symbol, '1d')));
  } finally { marketRunning = false; }
}
const marketTimer = setInterval(() => { void refreshMarkets(); }, 300_000);
marketTimer.unref();
const server = createServer(app);
let closeDev: (() => Promise<void>) | undefined;
if (process.argv.includes('--dev')) {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({ root, configFile: resolve(root, 'vite.config.ts'), server: { middlewareMode: true, hmr: { server }, allowedHosts: ['127.0.0.1'] } });
  app.use(vite.middlewares); closeDev = () => vite.close();
} else {
  app.use(express.static(resolve(root, 'dist'), { index: 'index.html' }));
  app.use((_req, res) => res.status(404).send('Ruta no encontrada. Ejecuta npm run build antes de iniciar.'));
}
server.listen(port, host, () => { console.log(`CodosBrain · local · ${origin}`); void refreshMarkets(); void processor.run(); });
server.on('error', error => { console.error(error.message); store.close(); process.exitCode = 1; });
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => {
  clearInterval(marketTimer);
  clearInterval(mailTimer);
  server.close(async () => { await processor.stop(); await closeDev?.(); store.close(); process.exit(0); });
  server.closeIdleConnections();
});
