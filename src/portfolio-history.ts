import { positionValueMinor, type MarketRange, type MarketSeries } from './investment-model.ts';
type Holding={symbol:string;quantity:string;currency:string;marketEnabled?:boolean};
/** Constant current holdings valued at matching observations; not realized investment returns. */
export function portfolioHistory(positions:Holding[],series:MarketSeries[],range:MarketRange) {
 const included=positions.filter(p=>p.currency==='USD'&&p.marketEnabled);
 const symbols=[...new Set(included.map(p=>p.symbol))];
 const histories=symbols.map(symbol=>series.find(s=>s.symbol===symbol&&s.currency==='USD'&&s.range===range&&s.points.length));
 const missing=symbols.filter((_,i)=>!histories[i]);
 const result={points:[] as {time:number;price:number;minor:string}[],changePercent:null as number|null,missing,excluded:positions.length-included.length,included:included.length,stale:histories.some(s=>s?.stale)};
 if(missing.length||!histories.length)return result;
 const bucket=(time:number)=>range==='1d'||range==='1w'?String(time):new Date(time).toISOString().slice(0,10);
 const maps=histories.map(s=>new Map(s!.points.filter(p=>Number.isFinite(p.time)&&Number.isFinite(p.price)&&p.price>0).map(p=>[bucket(p.time),p])));
 for(const [key,first] of maps[0]) {
  if(!maps.every(map=>map.has(key)))continue;
  const minor=included.reduce((sum,p)=>sum+BigInt(positionValueMinor(p.quantity,maps[symbols.indexOf(p.symbol)].get(key)!.price.toFixed(8))),0n);
  if(minor>BigInt(Number.MAX_SAFE_INTEGER))continue;
  result.points.push({time:first.time,price:Number(minor)/100,minor:minor.toString()});
 }
 result.points.sort((a,b)=>a.time-b.time);
 if(result.points.length>1&&result.points[0].price>0)result.changePercent=(result.points.at(-1)!.price/result.points[0].price-1)*100;
 return result;
}
