import test from 'node:test';
import assert from 'node:assert/strict';
import { portfolioHistory } from '../src/portfolio-history.ts';
import type { MarketSeries } from '../src/investment-model.ts';
const series=(symbol:string,prices:number[]):MarketSeries=>({symbol,range:'1mo',currency:'USD',price:'100',previousClose:null,marketAt:'',fetchedAt:'',exchange:'',session:'',stale:false,source:'test',points:prices.map((price,i)=>({time:Date.UTC(2026,10,i+1,14,30),price}))});
const positions=[{symbol:'AAA',quantity:'2',currency:'USD',marketEnabled:true},{symbol:'BBB',quantity:'0.5',currency:'USD',marketEnabled:true}];
test('portfolio uses quantities and common dates, not the average of unit prices',()=>{
 const result=portfolioHistory(positions,[series('AAA',[10,12,14]),series('BBB',[100,110,120])],'1mo');
 assert.deepEqual(result.points.map(p=>p.minor),['7000','7900','8800']);assert.equal(result.changePercent, (88/70-1)*100);
 const sparse=series('BBB',[100,110,120]);sparse.points.splice(1,1);
 assert.deepEqual(portfolioHistory(positions,[series('AAA',[10,12,14]),sparse],'1mo').points.map(p=>p.minor),['7000','8800']);
});
test('missing histories cannot masquerade as the whole portfolio; manual and other currencies are explicit exclusions',()=>{
 const result=portfolioHistory([...positions,{symbol:'MAN',quantity:'1',currency:'COP',marketEnabled:false}],[series('AAA',[10,12])],'1mo');
 assert.equal(result.points.length,0);assert.deepEqual(result.missing,['BBB']);assert.equal(result.excluded,1);
 const stale={...series('BBB',[100,110]),stale:true};assert.equal(portfolioHistory(positions,[series('AAA',[10,12]),stale],'1mo').stale,true);
 assert.equal(portfolioHistory(positions,[series('AAA',[10,12]),stale],'1y').points.length,0);
});
