import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartTheme } from './design-system.ts';
import { Button } from './ui.tsx';
import { MARKET_RANGES, type MarketRange, type MarketSeries } from './investment-model.ts';
import { request } from './api.ts';
const rangeNames=['1 día','1 semana','1 mes','3 meses','5 meses','1 año'];
const inFlight=new Map<string,Promise<MarketSeries>>();
export function loadMarketHistory(symbol:string,range:MarketRange) {
 const key=symbol+':'+range;
 if(!inFlight.has(key))inFlight.set(key,request<MarketSeries>(`/market/${encodeURIComponent(symbol)}?range=${range}`).finally(()=>inFlight.delete(key)));
 return inFlight.get(key)!;
}
export function HistoryRangePicker({range,onChange,label}:{range:MarketRange;onChange:(range:MarketRange)=>void;label:string}) {
 return <div className="investment-ranges" role="group" aria-label={label}>{MARKET_RANGES.map(([value,title],i)=><Button key={value} variant={range===value?'primary':'ghost'} size="sm" aria-label={rangeNames[i]} aria-pressed={range===value} onClick={()=>onChange(value)}>{title}</Button>)}</div>;
}
export function MarketHistoryChart({points,range,label,height=270,valueLabel='Precio'}:{points:{time:number;price:number}[];range:MarketRange;label:string;height?:number;valueLabel?:string}) {
 const id=useId();
 const dollars=(value:number)=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(value);
 return <div role="img" aria-label={label}><ResponsiveContainer width="100%" height={height} minWidth={0}><AreaChart data={points} margin={{top:16,right:12,left:0,bottom:0}} accessibilityLayer>
  <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.3}/><stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.01}/></linearGradient></defs>
  <CartesianGrid vertical={false} stroke="var(--color-divider)" strokeDasharray="3 5"/>
  <XAxis dataKey="time" type="number" domain={['dataMin','dataMax']} scale="time" tickFormatter={value=>new Date(value).toLocaleString('es-CO',range==='1d'?{hour:'2-digit',minute:'2-digit',timeZone:'America/Bogota'}:{day:'numeric',month:'short',timeZone:'America/Bogota'})} minTickGap={50} tick={chartTheme.tick} axisLine={false} tickLine={false}/>
  <YAxis domain={['auto','auto']} width={65} tickFormatter={value=>'$'+new Intl.NumberFormat('es-CO',{notation:'compact',maximumFractionDigits:1}).format(Number(value))} tick={chartTheme.tick} axisLine={false} tickLine={false}/>
  <Tooltip contentStyle={chartTheme.tooltip} labelFormatter={value=>new Date(Number(value)).toLocaleString('es-CO',{timeZone:'America/Bogota'})} formatter={value=>[dollars(Number(value)),valueLabel]}/>
  <Area type="linear" dataKey="price" stroke="var(--color-primary)" fill={`url(#${id})`} strokeWidth={2} isAnimationActive={false}/>
 </AreaChart></ResponsiveContainer></div>;
}
