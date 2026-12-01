import express from 'express';
import { createServer } from 'node:http';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore } from './store.ts';
import { createApp } from './app.ts';
import { MarketData } from './market.ts';
import { runtimeConfig } from './runtime.ts';
import { deploymentSecrets } from './deployment-env.ts';
import { withAccessHash } from './access-env.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const { host, port, dbPath, origin, access, production, telegramReceiver } = runtimeConfig(await withAccessHash(process.env), root);
const secrets=deploymentSecrets(process.env);
const development = process.argv.includes('--dev');
if (production && development) throw new Error('Vite dev no está permitido en producción.');
if (!development && !existsSync(resolve(root, 'dist/index.html'))) throw new Error('Ejecuta npm run build antes de iniciar.');
mkdirSync(dirname(dbPath), { recursive: true });
const store = openStore(dbPath,secrets);
const market = new MarketData(store.marketCache);
const app = createApp(store, { origin, market, access });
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
if (development) {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({ root, configFile: resolve(root, 'vite.config.ts'), server: { middlewareMode: true, hmr: { server }, allowedHosts: ['127.0.0.1'] } });
  app.use(vite.middlewares); closeDev = () => vite.close();
} else {
  app.use(express.static(resolve(root, 'dist'), { index: 'index.html' }));
  app.use((_req, res) => res.status(404).send('Ruta no encontrada. Ejecuta npm run build antes de iniciar.'));
}
server.listen(port, host, () => { console.log(`CodosBrain · ${production ? 'producción' : 'local'} · ${origin}`); if(telegramReceiver)app.locals.telegramChannel.start(); else void app.locals.telegramChannel.stop(); void refreshMarkets(); void processor.run(); });
server.on('error', error => { console.error(error.message); store.close(); process.exitCode = 1; });
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => {
  clearInterval(marketTimer);
  clearInterval(mailTimer);
  void app.locals.telegramChannel.stop();
  void app.locals.centralAgent.stop();
  server.close(async () => { await app.locals.telegramChannel.stop(); await app.locals.centralAgent.stop(); await processor.stop(); await closeDev?.(); store.close(); process.exit(0); });
  server.closeIdleConnections();
});
