import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyPortfolio} from '../src/investment-model.ts';

test('variación diaria ponderada: cierre anterior, sin confundir referencias ni datos parciales',()=>{
 const positions=[{symbol:'A',quantity:'2',currency:'USD',marketEnabled:true},{symbol:'B',quantity:'1',currency:'USD',marketEnabled:true}];
 const quotes=[{symbol:'A',data:{price:'110',previousClose:100,stale:false}},{symbol:'B',data:{price:'180',previousClose:200,stale:false}}];
 assert.deepEqual(dailyPortfolio(positions,quotes),{total:'40000',previous:'40000',change:0,complete:true});
 quotes[1].data.price='220';assert.equal(dailyPortfolio(positions,quotes).change,10);
 quotes[1].data.stale=true;assert.equal(dailyPortfolio(positions,quotes).change,null);
 assert.equal(dailyPortfolio(positions,quotes.slice(0,1)).total,null);
 assert.equal(dailyPortfolio([],[]).change,null);
});
