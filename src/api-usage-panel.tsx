import {useEffect, useState} from 'react';
import {Activity, RefreshCw} from 'lucide-react';
import {request} from './api.ts';
import {Button} from './ui.tsx';
import {Skeleton} from './loading.tsx';
import type {ApiUsageSummary} from '../shared/api-usage.ts';

const count = new Intl.NumberFormat('es-CO');
const dollars = new Intl.NumberFormat('es-CO', {minimumFractionDigits:2, maximumFractionDigits:6});
function usd(value: string) {
  const amount = Number(value);
  return amount > 0 && amount < .000001 ? '< US$ 0,000001' : `US$ ${dollars.format(amount)}`;
}

export function ApiUsagePanel({refreshKey, api = request}: {refreshKey: number; api?: typeof request}) {
  const [data, setData] = useState<ApiUsageSummary>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true, pending = false;
    const refresh = async () => {
      if (pending) return;
      pending = true;
      try {
        const next = await api<ApiUsageSummary>('/usage');
        if (!next?.today || !next.monthToDate || !next.pricing || !Number.isFinite(next.dailyLimit)) throw new Error('Consumo no disponible');
        if (current) {setData(next); setFailed(false);}
      } catch {if (current) setFailed(true);}
      finally {pending = false;}
    };
    const visibleRefresh = () => {if (document.visibilityState !== 'hidden') void refresh();};
    void refresh();
    const timer = window.setInterval(visibleRefresh, 15000);
    window.addEventListener('focus', visibleRefresh);
    document.addEventListener('visibilitychange', visibleRefresh);
    return () => {current = false; window.clearInterval(timer); window.removeEventListener('focus', visibleRefresh); document.removeEventListener('visibilitychange', visibleRefresh);};
  }, [api, refreshKey, retry]);

  return <section className="api-usage" aria-label="Consumo de API">
    <div className="api-usage-heading"><Activity aria-hidden="true"/><span>Consumo API</span><Button variant="ghost" size="sm" aria-label="Actualizar consumo" title="Actualizar consumo" onClick={()=>setRetry(n=>n+1)}><RefreshCw aria-hidden="true"/></Button></div>
    {!data && !failed && <div className="api-usage-loading" role="status" aria-label="Cargando consumo de API"><Skeleton shape="title"/><Skeleton/><Skeleton/></div>}
    {data && <>
      <div className="api-usage-cost"><span>Este mes · estimado</span><strong>{usd(data.monthToDate.estimatedUsd)}</strong></div>
      <dl className="api-usage-summary"><div><dt>Hoy</dt><dd>{usd(data.today.estimatedUsd)}</dd></div><div><dt>Llamadas</dt><dd>{count.format(data.today.attempts)} / {count.format(data.dailyLimit)}</dd></div></dl>
      <progress aria-label="Llamadas de hoy" value={Math.min(data.today.attempts,data.dailyLimit)} max={data.dailyLimit}/>
      <details className="api-usage-details"><summary>Gemini · ver detalle</summary>
        <dl><div><dt>Tokens de entrada · mes</dt><dd>{count.format(data.monthToDate.inputTokens)}</dd></div><div><dt>Tokens de salida · mes</dt><dd>{count.format(data.monthToDate.outputTokens)}</dd></div><div><dt>Llamadas · mes</dt><dd>{count.format(data.monthToDate.attempts)}</dd></div></dl>
        <p>{data.model}</p>
        <p>US$ {data.pricing.inputPerMillion} entrada y US$ {data.pricing.outputPerMillion} salida por millón de tokens.</p>
        <p>Estimación de los tokens registrados en CodosBrain, incluido razonamiento. Excluye descuentos, impuestos, uso externo y solicitudes sin consumo reportado. Los reintentos cuentan como llamadas; el límite diario no es un tope de dinero.</p>
        <time dateTime={data.updatedAt}>Actualizado {new Date(data.updatedAt).toLocaleTimeString('es-CO',{timeZone:data.timeZone,hour:'2-digit',minute:'2-digit'})} · Bogotá</time>
        <a href="https://aistudio.google.com/usage" target="_blank" rel="noreferrer">Ver consumo en Google ↗</a>
        <a href={data.pricing.source} target="_blank" rel="noreferrer">Tarifas de referencia ↗</a>
      </details>
    </>}
    {failed && <p className="api-usage-error" role="status">{data ? 'Sin actualizar · último dato disponible' : 'Consumo no disponible'}</p>}
  </section>;
}
