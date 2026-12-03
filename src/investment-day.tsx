import {useEffect,useState} from 'react';
import {Eye,EyeOff,TrendingUp} from 'lucide-react';
import {Button} from './ui.tsx';
import {request} from './api.ts';
import {dailyPortfolio,usd,type MarketSeries} from './investment-model.ts';
import type {FinanceRecord} from '../server/finance.ts';

export function InvestmentDay({positions,onOpen}:{positions:FinanceRecord[];onOpen:()=>void}){
 const [quotes,setQuotes]=useState<{symbol:string;data?:MarketSeries}[]>([]),[failed,setFailed]=useState(false);
 const [hidden,setHidden]=useState(()=>{try{return localStorage.getItem('codosbrain:home-investments-hidden')==='true';}catch{return false;}});
 const key=positions.map(p=>p.symbol).join(',');
 useEffect(()=>{let active=true;const refresh=()=>{if(document.hidden)return;void request<{quotes:typeof quotes}>('/market/quotes').then(r=>{if(active){setQuotes(r.quotes);setFailed(false);}}).catch(()=>{if(active)setFailed(true);});};refresh();const timer=window.setInterval(refresh,300000);document.addEventListener('visibilitychange',refresh);return()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};},[key]);
 const day=dailyPortfolio(positions.map(p=>({symbol:p.symbol,quantity:p.quantity,currency:p.currency,marketEnabled:p.marketEnabled})),quotes);
 const change=failed?null:day.change;
 return <section className="investment-day" aria-label="Inversiones de hoy"><div className="investment-day-heading"><Button variant="ghost" size="sm" icon={<TrendingUp/>} onClick={onOpen}>Mis inversiones · USD</Button><Button variant="ghost" size="sm" iconOnly icon={hidden?<EyeOff/>:<Eye/>} aria-label={hidden?'Mostrar inversiones':'Ocultar inversiones'} aria-pressed={hidden} onClick={()=>setHidden(value=>{try{localStorage.setItem('codosbrain:home-investments-hidden',String(!value));}catch{}return !value;})}/></div><div className="investment-day-value" data-tone={change===null||change===0?'neutral':change>0?'positive':'negative'}><strong>{hidden?'••••••':day.total===null?'—':usd(day.total)}</strong><span>{hidden?'•••':change===null?'—':`${change>0?'+':''}${change.toLocaleString('es-CO',{maximumFractionDigits:2})}%`}</span></div><small>{!positions.length?'Sin posiciones registradas':change===null?'Comparación diaria no disponible':'Respecto al cierre anterior'}</small></section>;
}
