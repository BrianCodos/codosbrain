import { chartTheme } from './design-system.ts';
import { Table } from './data-table.tsx';
import { useEffect, useState, useCallback, useRef } from 'react';
import { PageToolbar } from './page-toolbar.tsx';
import type { CSSProperties } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { FinanceRecord } from '../server/finance.ts';
import { request } from './api.ts';
import { Badge, Button, Disclosure, EmptyState, SectionHeader, Surface } from './ui.tsx';
import { MARKET_RANGES, positionValueMinor, usd, type MarketRange, type MarketSeries } from './investment-model.ts';

type Quote = { symbol: string; data?: MarketSeries; error?: string };
const colors = chartTheme.series;
const rangeNames = ['1 día', '1 semana', '1 mes', '3 meses', '5 meses', '1 año'];
const stamp = (date: string) => new Date(date).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', year: 'numeric' });
const priceText = (price: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(price);
const percent = (value: number) => `${value > 0 ? '+' : ''}${value.toLocaleString('es-CO', { maximumFractionDigits: 2 })}%`;
const reference = (row: FinanceRecord) => row.totalValueMinor ?? (BigInt(row.valueMinor) * BigInt(row.quantity)).toString();

export function Investments({ positions, snapshots = [], onManual, onEdit, onQuotesUpdated }: { positions: FinanceRecord[]; snapshots?: FinanceRecord[]; onManual: () => void; onEdit: (row: FinanceRecord) => void; onQuotesUpdated?: () => void }) {
  const notify = useRef(onQuotesUpdated); notify.current = onQuotesUpdated;
  const [selected, setSelected] = useState(positions.find(row => row.marketEnabled)?.id ?? positions[0]?.id ?? '');
  const [range, setRange] = useState<MarketRange>('1mo');
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [series, setSeries] = useState<MarketSeries | null>(null);
  const [error, setError] = useState('');
  const [quoteError, setQuoteError] = useState('');
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick(value => value + 1), []);
  const active = positions.find(row => row.id === selected) ?? positions[0];
  const symbol = active?.symbol as string | undefined;
  const symbolKey = positions.filter(row => row.marketEnabled).map(row => row.symbol).join(',');
  useEffect(() => {
    const timer = window.setInterval(() => { if (!document.hidden) refresh(); }, 300_000);
    const visible = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', visible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [refresh]);
  useEffect(() => {
    let cancelled = false;
    if (!symbolKey) return;
    request<{ quotes: Quote[] }>('/market/quotes').then(result => { if (!cancelled) { setQuotes(result.quotes); setQuoteError(''); notify.current?.(); } }).catch(() => { if (!cancelled) setQuoteError('No se pudo actualizar el portafolio. Se conservan los últimos valores.'); });
    return () => { cancelled = true; };
  }, [symbolKey, tick]);
  useEffect(() => {
    let cancelled = false;
    setSeries(previous => previous && previous.symbol === symbol && previous.range === range ? previous : null); setError('');
    if (!active?.marketEnabled || !symbol) { setLoading(false); return; }
    setLoading(true);
    request<MarketSeries>(`/market/${encodeURIComponent(symbol)}?range=${range}`).then(result => { if (!cancelled) setSeries(result); }).catch(err => {
      if (!cancelled) { setError(err.message); setSeries(previous => previous && previous.symbol === symbol && previous.range === range ? { ...previous, stale: true, error: `${err.message} Se conserva el último gráfico consultado.` } : null); }
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [symbol, active?.marketEnabled, range, tick]);
  const rows = positions.map((row, index) => {
    const quote = quotes.find(item => item.symbol === row.symbol)?.data;
    return { row, quote, value: quote ? positionValueMinor(row.quantity, quote.price) : reference(row), color: colors[index % colors.length] };
  });
  const usdRows = rows.filter(item => item.row.currency === 'USD');
  const total = usdRows.reduce((sum, item) => sum + BigInt(item.value), 0n);
  const baseline = usdRows.reduce((sum, item) => sum + BigInt(reference(item.row)), 0n);
  const complete = usdRows.length > 0 && usdRows.every(item => item.quote && !item.quote.stale) && !quoteError;
  const anyQuote = usdRows.some(item => item.quote);
  const failed = quoteError || quotes.some(item => item.error || item.data?.stale);
  const lastFetched = quotes.flatMap(item => item.data ? [item.data.fetchedAt] : []).sort()[0];
  const oldestMarketAt = quotes.flatMap(item => item.data ? [item.data.marketAt] : []).sort()[0];
  const selectedRow = rows.find(item => item.row.id === active?.id);
  const chart = series && series.symbol === symbol && series.range === range ? series : null;
  const first = chart?.points[0]?.price, last = chart?.points.at(-1)?.price;
  const change = first && last ? (last / first - 1) * 100 : null;
  let offset = 0;
  const gradient = usdRows.map(item => { const start = offset; offset += total > 0n ? Number(BigInt(item.value) * 10000n / total) / 100 : 0; return `${item.color} ${start}% ${offset}%`; }).join(',');

  return <div className="investments-workspace">
    <PageToolbar label="Inversiones" context={`${positions.length} posiciones`}>
      <Button variant="secondary" onClick={onManual}>Añadir posición manual</Button>
      <Button variant="secondary" onClick={refresh} busy={loading}>Actualizar</Button>
    </PageToolbar>
    <div className="investment-status" role="status"><Badge tone={failed ? 'warning' : symbolKey ? 'success' : 'neutral'}>{failed ? 'Actualización parcial' : symbolKey ? 'Actualización automática · 5 min' : 'Valoración manual'}</Badge><span>{lastFetched ? `Consultado ${stamp(lastFetched)}` : symbolKey ? 'Consultando cotizaciones…' : 'Actualiza cada posición desde su ficha.'}</span></div>
    {quoteError && <p role="alert" className="investment-notice">{quoteError}</p>}
    <div className="investment-overview">
      <Surface className="investment-total"><span className="investment-eyebrow">{complete ? 'Valor estimado · USD' : anyQuote ? 'Valoración mixta · USD' : 'Valor de referencia · USD'}</span><p className="investment-big-number">{usd(total)}</p>
        <div className="investment-summary-line"><span>{positions.length} posiciones</span><span>Moneda base USD</span></div>
        {oldestMarketAt && <p className="investment-reference">Cotización más antigua: {stamp(oldestMarketAt)}</p>}
        <p className="investment-reference">Captura: {usd(baseline)}{positions.find(row => row.snapshotDate) ? ` · ${positions.find(row => row.snapshotDate)?.snapshotDate}` : ''}</p>
        {complete && <p className="investment-difference" data-tone={total >= baseline ? 'positive' : 'negative'}>{usd(total - baseline)} respecto a la captura</p>}
        {!complete && <p className="investment-reference">{anyQuote ? 'Combina cotizaciones disponibles y valores de referencia.' : 'Los valores de referencia se conservan hasta recibir cotizaciones.'}</p>}
      </Surface>
      <Surface className="investment-allocation" aria-label="Distribución del portafolio USD"><div className="investment-donut" style={{ background: gradient ? `conic-gradient(${gradient})` : 'var(--color-raised)' }} aria-hidden="true"><div><strong>{usdRows.length}</strong><span>activos USD</span></div></div>
        <div className="investment-allocation-legend"><h3>Distribución</h3>{usdRows.map(item => <div key={item.row.id}><span className="investment-dot" style={{ background: item.color }} /><span>{item.row.symbol}</span><strong>{total > 0n ? (Number(BigInt(item.value) * 10000n / total) / 100).toLocaleString('es-CO', { minimumFractionDigits: 2 }) : '0'}%</strong></div>)}</div>
      </Surface>
    </div>
    <div className="investment-detail-layout">
      <Surface className="investment-holdings"><div className="investment-section-heading"><h3>Mis activos</h3><span>Valor / participación</span></div>
        {rows.map(item => <button type="button" key={item.row.id} className="investment-position" aria-pressed={active?.id === item.row.id} onClick={() => setSelected(item.row.id)}>
          <span className="investment-symbol-icon" style={{ '--asset-color': item.color } as CSSProperties}>{item.row.symbol.slice(0, 2)}</span>
          <span className="investment-position-name"><strong>{item.row.symbol}</strong><small>{item.row.quantity} unidades</small></span>
          <span className="investment-position-value"><strong>{item.row.currency === 'USD' ? usd(item.value) : `${BigInt(item.value).toLocaleString('es-CO')} COP`}</strong><small>{item.quote ? `${total > 0n ? percent(Number(BigInt(item.value) * 10000n / total) / 100).replace('+', '') : '0%'}${item.quote.stale || quoteError ? ' · guardado' : ''}` : 'Referencia'}</small></span>
        </button>)}
        {!rows.length && <EmptyState title="Sin posiciones">Añade tu primera posición.</EmptyState>}
      </Surface>
      <Surface className="investment-chart-panel">
        {active ? <>
          <div className="investment-chart-heading"><div><span className="investment-eyebrow">{active.symbol} · {chart?.exchange ?? 'Tu posición'}</span><h3>{active.name ?? active.symbol}</h3></div><Badge>{active.symbol === 'GOOGL' ? 'Acción' : active.marketEnabled ? 'Fondo cotizado' : 'Manual'}</Badge></div>
          <div className="investment-price-row"><strong>{chart ? priceText(Number(chart.price)) : selectedRow?.quote ? priceText(Number(selectedRow.quote.price)) : '—'}</strong><span className="investment-period-change" data-tone={(change ?? 0) >= 0 ? 'positive' : 'negative'}>{change === null ? 'Precio por unidad' : `${percent(change)} en el gráfico`}</span></div>
          <div className="investment-ranges" role="group" aria-label="Periodo del gráfico">{MARKET_RANGES.map(([value, label], index) => <Button key={value} variant={range === value ? 'primary' : 'ghost'} size="sm" aria-label={rangeNames[index]} aria-pressed={range === value} onClick={() => setRange(value)}>{label}</Button>)}</div>
          <div className="investment-chart" aria-busy={loading}>
            {chart ? <ResponsiveContainer width="100%" height={270} minWidth={0}><AreaChart data={chart.points} margin={{ top: 20, right: 12, left: 0, bottom: 0 }} accessibilityLayer>
              <defs><linearGradient id="investmentArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.01} /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke="var(--color-divider)" strokeDasharray="3 5" />
              <XAxis dataKey="time" type="number" domain={['dataMin', 'dataMax']} scale="time" tickFormatter={value => range === '1d' ? new Date(value).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' }) : new Date(value).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'America/Bogota' })} minTickGap={50} tick={chartTheme.tick} axisLine={false} tickLine={false} />
              <YAxis domain={['auto', 'auto']} width={55} tickFormatter={value => `$${Number(value).toFixed(0)}`} tick={chartTheme.tick} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={chartTheme.tooltip} labelFormatter={value => stamp(new Date(Number(value)).toISOString())} formatter={value => [priceText(Number(value)), 'Precio']} />
              <Area type="linear" dataKey="price" stroke="var(--color-primary)" fill="url(#investmentArea)" strokeWidth={2} isAnimationActive={false} />
            </AreaChart></ResponsiveContainer> : <EmptyState title={loading ? 'Cargando evolución…' : error ? 'Historial no disponible' : 'Sin historial de mercado'}>{error || (!active.marketEnabled ? 'Esta posición utiliza valoración manual.' : 'Esperando precios de la fuente.')}</EmptyState>}
          </div>
          {chart && <div className="investment-chart-caption"><span>{chart.session} · {chart.points.length} observaciones</span><span>{stamp(new Date(chart.points[0].time).toISOString())} — {stamp(new Date(chart.points.at(-1)!.time).toISOString())}</span></div>}
          {chart?.stale && <p className="investment-notice" role="status">{chart.error}</p>}
          <div className="investment-position-facts"><div><span>Tu posición</span><strong>{active.quantity} unidades</strong></div><div><span>{selectedRow?.quote ? 'Valor estimado' : 'Valor de referencia'}</span><strong>{active.currency === 'USD' ? usd(selectedRow?.value ?? '0') : `${selectedRow?.value} COP`}</strong></div></div>
          {chart && <p className="investment-reference">Cotización: {stamp(chart.marketAt)} · {chart.source}. Puede tener demora.</p>}
          {!active.marketEnabled && <Button variant="secondary" onClick={() => onEdit(active)}>Editar valoración</Button>}
        </> : <EmptyState title="Selecciona un activo" />}
      </Surface>
    </div>
    <Disclosure label="Datos de origen y actualización">
      <p>Las cantidades corresponden a tus capturas. Los precios y el historial se consultan cada cinco minutos mientras el servidor local esté encendido; al volver a esta vista se consulta de nuevo. Compras y ventas nuevas requieren actualizar las posiciones.</p>
      <p>Los gráficos muestran precios de mercado, no la rentabilidad de tu inversión. 1D corresponde a la última sesión disponible; 1S, a cinco sesiones. Las demás vistas usan cierres diarios. No incluyen dividendos ni comisiones.</p>
      <p>Fuente: <a href="https://finance.yahoo.com/" target="_blank" rel="noreferrer">Yahoo Finance</a> · <a href="https://help.yahoo.com/kb/finance/article-exchanges-data-delays-sln2310.html" target="_blank" rel="noreferrer">Información sobre demoras</a>. Solo se envía el símbolo del activo; cantidades e importes permanecen en este equipo.</p>
      {positions.some(row => row.snapshotDate) && <>
        {snapshots.map(snapshot => <p key={snapshot.id}>Capturas del {snapshot.snapshotDate}, interpretadas en USD. Total mostrado: {usd(snapshot.reportedTotalMinor)}; suma de posiciones: {usd(snapshot.totalValueMinor)}. Diferencia de origen: {usd(snapshot.differenceMinor)}.</p>)}
        <p>Variaciones de las capturas · Periodo no indicado</p>
        <Table label="Capturas de inversiones" data={positions.filter(row => row.snapshotDate)} rowKey={row => row.id} columns={[
          { key: 'symbol', header: 'Activo', filter: 'text', value: row => row.symbol, render: row => row.symbol },
          { key: 'value', header: 'Valor capturado USD', align: 'right', filter: 'number', value: row => { const minor = reference(row).padStart(3, '0'); return minor.slice(0, -2) + '.' + minor.slice(-2); }, render: row => usd(reference(row)) },
          { key: 'change', header: 'Variación capturada', align: 'right', render: row => <>{usd(row.displayedPnlMinor)} ({row.displayedPnlPercent}%)</> },
        ]} />
        <p>El costo de compra y las fechas de adquisición no aparecen en las capturas.</p>
      </>}
    </Disclosure>
  </div>;
}
