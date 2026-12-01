import {ChartFrame,Skeleton} from './loading.tsx';
import { useEffect,useState } from 'react';
import type { FinanceRecord } from '../server/finance.ts';
import { portfolioHistory } from './portfolio-history.ts';
import { type MarketRange,type MarketSeries,usd } from './investment-model.ts';
import { HistoryRangePicker,loadMarketHistory,MarketHistoryChart } from './market-history-chart.tsx';
import {chartTheme} from './design-system.ts';
export function PortfolioChart({positions,tick,total,label}:{positions:FinanceRecord[];tick:number;total:bigint;label:string}) {
 const [range,setRange]=useState<MarketRange>('1mo'),[histories,setHistories]=useState<MarketSeries[]>([]),[settled,setSettled]=useState('');
 const symbols=[...new Set(positions.filter(p=>p.marketEnabled&&p.currency==='USD').map(p=>p.symbol as string))].sort();
 const key=symbols.join(',');
 const requestKey=key+':'+range+':'+tick,loading=!!key&&settled!==requestKey;
 useEffect(()=>{
  let cancelled=false;setHistories(previous=>previous.filter(s=>s.range===range&&symbols.includes(s.symbol)));
  if(!key)return;
  void Promise.allSettled(symbols.map(symbol=>loadMarketHistory(symbol,range))).then(results=>{
   if(cancelled)return;
   setHistories(previous=>results.flatMap((result,i)=>result.status==='fulfilled'?[result.value]:previous.filter(s=>s.symbol===symbols[i]&&s.range===range).map(s=>({...s,stale:true}))));setSettled(requestKey);
  });
  return ()=>{cancelled=true;};
 },[key,range,tick]);
 const history=portfolioHistory(positions.map(p=>({symbol:p.symbol,quantity:p.quantity,currency:p.currency,marketEnabled:p.marketEnabled})),histories,range),last=history.points.at(-1);
 return <><span className="investment-eyebrow">{label}</span>
  <div className="portfolio-value" aria-label="Valor del portafolio" data-tone={history.changePercent===null||history.changePercent===0?'neutral':history.changePercent>0?'positive':'negative'}>
   <p className="investment-big-number">{usd(total)}</p>
   {history.changePercent!==null?<span className="investment-period-change">{history.changePercent>0?'+':''}{history.changePercent.toLocaleString('es-CO',{maximumFractionDigits:2})}% <span className="portfolio-period-label">en el periodo</span></span>:<span className="ui-inline-loading">{loading&&<Skeleton/>}</span>}
  </div>
 <section className="portfolio-history" aria-label="Evolución del portafolio" aria-busy={loading}>
  <div className="investment-section-heading"><h3>Evolución del portafolio</h3></div>
  <HistoryRangePicker range={range} onChange={setRange} label="Periodo del portafolio"/>
  <ChartFrame height={chartTheme.height.portfolio} contentKey={key+range} loading={loading} hasContent={history.points.length>1} label="Consultando evolución conjunta…">
   {history.points.length>1?<MarketHistoryChart points={history.points} range={range} height={chartTheme.height.portfolio} label="Valor conjunto de las inversiones en USD" valueLabel="Portafolio"/>:<div className="ui-empty" role="status">{history.missing.length?`Historial incompleto: falta ${history.missing.join(', ')}.`:'Sin suficientes cotizaciones comunes para este periodo.'}</div>}
  </ChartFrame>
  <div className="investment-chart-caption">{history.points.length>1?<><span>Inicio {usd(history.points[0].minor)}</span><span>Último {usd(last!.minor)}</span></>:loading?<><span className="ui-inline-loading"><Skeleton/></span><span className="ui-inline-loading"><Skeleton/></span></>:null}</div>
  <p className="investment-reference">Cantidades actuales · activos cotizados en USD · sin aportes ni retiros{history.excluded?` · ${history.excluded} posiciones fuera del gráfico`:''}</p>
  {history.stale&&<p role="status" className="investment-notice">Incluye historial guardado pendiente de actualizar.</p>}
 </section></>;
}
