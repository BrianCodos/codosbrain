import test from 'node:test';
import assert from 'node:assert/strict';
import { SubscriptionAnalyzer } from '../server/subscription-import.ts';
test('importación: extrae borradores revisables, valida salida y no ejecuta instrucciones del documento',async()=>{
 const text='Servicio: Música. Precio mensual COP 19900. Renovación 2026-12-10.';
 const row={name:'Música',amount:'19900.00',currency:'COP',cycle:'monthly',renewal:'2026-12-10',notes:'',evidence:'Precio mensual COP 19900.'};
 let sent:any;let result:any={items:[row]};
 const analyzer=new SubscriptionAnalyzer(async (_url,init)=>{sent=JSON.parse(init!.body as string);return new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(result)}]}}],usageMetadata:{promptTokenCount:10}}));});
 const answer=await analyzer.analyze(text,'test-key');assert.equal(answer.items[0].amount,'19900.00');assert.equal(answer.inputTokens,10);assert.match(sent.systemInstruction.parts[0].text,/NO CONFIABLE/);
 result={items:[{...row,amount:'NaN'}]};await assert.rejects(()=>analyzer.analyze(text,'test-key'));
 result={items:[{...row,evidence:'No aparece'}]};await assert.rejects(()=>analyzer.analyze(text,'test-key'));
 await assert.rejects(()=>analyzer.analyze('x'.repeat(40001),'test-key'));
});
