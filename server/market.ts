import { InputError } from './store.ts';
import { MARKET_RANGES, type MarketRange, type MarketSeries } from '../src/investment-model.ts';

type Cache = { read: (key: string) => MarketSeries | undefined; write: (key: string, value: MarketSeries) => void };
const intervals: Record<MarketRange, [string, string]> = { '1d': ['1d', '5m'], '1w': ['5d', '30m'], '1mo': ['1mo', '1d'], '3mo': ['3mo', '1d'], '5mo': ['6mo', '1d'], '1y': ['1y', '1d'] };
const REFRESH_MS = 300_000;
export class MarketData {
  private cache: Cache;
  private fetcher: typeof fetch;
  private now: () => number;
  private pending = new Map<string, Promise<MarketSeries>>();
  private retryAt = new Map<string, number>();
  constructor(cache: Cache, fetcher: typeof fetch = fetch, now = Date.now) { this.cache = cache; this.fetcher = fetcher; this.now = now; }
  async get(symbol: string, requested: string): Promise<MarketSeries> {
    if (!/^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol) || !MARKET_RANGES.some(([key]) => key === requested)) throw new InputError('Activo o intervalo inválido.');
    const range = requested as MarketRange, key = `${symbol}:${range}`, saved = this.cache.read(key);
    if ((this.retryAt.get(key) ?? 0) > this.now()) {
      if (saved) return { ...saved, stale: true, error: 'No se pudo actualizar. Se conserva la última consulta.' };
      throw new InputError('Cotización no disponible. Reintento automático en cinco minutos.');
    }
    if (saved && this.now() - Date.parse(saved.fetchedAt) < REFRESH_MS) return saved;
    const existing = this.pending.get(key); if (existing) return existing;
    const job = this.load(symbol, range).then(series => { this.cache.write(key, series); this.retryAt.delete(key); return series; }).catch(() => {
      this.retryAt.set(key, this.now() + REFRESH_MS);
      if (saved) return { ...saved, stale: true, error: 'No se pudo actualizar. Se conserva la última consulta.' };
      throw new InputError('Cotización no disponible. Reintento automático en cinco minutos.');
    }).finally(() => { this.pending.delete(key); });
    this.pending.set(key, job); return job;
  }
  private async load(symbol: string, range: MarketRange): Promise<MarketSeries> {
    const [period, interval] = intervals[range];
    const response = await this.fetcher(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${period}&interval=${interval}`, {
      signal: AbortSignal.timeout(12_000), headers: { Accept: 'application/json' }, redirect: 'error',
    });
    if (!response.ok) throw new Error('Provider unavailable');
    const data = await response.json(), chart = data?.chart?.result?.[0], meta = chart?.meta;
    const validPrice = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 1e9;
    if (meta?.symbol !== symbol || meta.currency !== 'USD' || !validPrice(meta.regularMarketPrice) || !Number.isFinite(meta.regularMarketTime) || meta.regularMarketTime <= 0 || meta.regularMarketTime * 1000 > this.now() + 300_000) throw new Error('Invalid quote');
    const timestamps = chart.timestamp, prices = chart.indicators?.quote?.[0]?.close;
    if (!Array.isArray(timestamps) || !Array.isArray(prices) || timestamps.length > 10000) throw new Error('Invalid history');
    let cutoff = 0;
    if (range === '5mo') {
      const start = new Date(this.now()), day = start.getUTCDate();
      start.setUTCDate(1); start.setUTCMonth(start.getUTCMonth() - 5);
      const lastDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
      start.setUTCDate(Math.min(day, lastDay)); start.setUTCHours(0, 0, 0, 0); cutoff = start.getTime() / 1000;
    }
    const points = timestamps.flatMap((time: unknown, i: number) => typeof time === 'number' && Number.isFinite(time) && time > 0 && time >= cutoff && time * 1000 <= this.now() + 300_000 && validPrice(prices[i]) ? [{ time: time * 1000, price: prices[i] }] : []).sort((a, b) => a.time - b.time);
    if (!points.length) throw new Error('Empty history');
    const session = meta.currentTradingPeriod?.regular, seconds = this.now() / 1000;
    return { symbol, currency: 'USD', price: meta.regularMarketPrice.toFixed(8).replace(/\.?0+$/, ''),
      previousClose: validPrice(meta.previousClose) ? meta.previousClose : range === '1d' && validPrice(meta.chartPreviousClose) ? meta.chartPreviousClose : null,
      marketAt: new Date(meta.regularMarketTime * 1000).toISOString(), fetchedAt: new Date(this.now()).toISOString(),
      exchange: typeof meta.exchangeName === 'string' ? meta.exchangeName.slice(0, 30) : 'EE. UU.',
      session: session && seconds >= session.start && seconds < session.end ? 'Sesión regular' : 'Fuera de sesión regular',
      points, range, stale: false, source: 'Yahoo Finance' };
  }
}
