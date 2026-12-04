import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {clinicalStore} from '../server/clinical-history.ts';import {documentsStore} from '../server/documents.ts';import {validateClinicalSummary,ClinicalSummarizer} from '../server/clinical-summary.ts';
test('historias: personas separadas, archivos autorizados, reintentos y resumen invalidado al revocar',()=>{const db=new DatabaseSync(':memory:');try{
 const docs=documentsStore(db,'a'),store=clinicalStore(db,'a',docs.get),other=clinicalStore(db,'b',documentsStore(db,'b').get);
 const doc=docs.upload({name:'consulta.txt',mimeType:'text/plain',data:Buffer.from('Alergia documentada: penicilina.').toString('base64'),idempotencyKey:'upload'});
 const row=store.add('self',{fileId:doc.id,text:'Alergia documentada: penicilina.',date:'2026-12-01',authorized:true});
 assert.equal(store.add('self',{fileId:doc.id,text:row.text,date:row.date,authorized:true}).id,row.id);assert.equal(store.list('child:one').length,0);assert.equal(other.list('self').length,0);
 const sources=store.sources('self');assert.equal(sources.length,1);
 assert.throws(()=>validateClinicalSummary({items:[{section:'Alergias',sourceId:row.id,quote:'No tiene alergias'}]},sources),/evidencia/);
 const items=validateClinicalSummary({items:[{section:'Alergias',sourceId:row.id,quote:row.text}]},sources);store.saveSummary('self',items,sources);assert.ok(store.summary('self'));
 store.authorize('self',row.id,false);assert.equal(store.sources('self').length,0);assert.equal(store.summary('self'),null);assert.throws(()=>store.saveSummary('self',items,sources),/cambiaron/);
 assert.throws(()=>other.add('self',{fileId:doc.id,text:row.text,date:row.date,authorized:true}),/encontrado/);
 }finally{db.close();}});
test('archivo y asociación clínica se guardan atómicamente',()=>{const db=new DatabaseSync(':memory:');try{const docs=documentsStore(db,'a'),store=clinicalStore(db,'a',docs.get);let fileId='';assert.throws(()=>store.importFile('self',{text:'',date:'2026-02-31',authorized:false},()=>{const doc=docs.upload({name:'prueba.txt',mimeType:'text/plain',data:Buffer.from('Prueba sintética').toString('base64'),idempotencyKey:'atomic'});fileId=doc.id;return doc;}));assert.throws(()=>docs.get(fileId));assert.equal(store.list('self').length,0);}finally{db.close();}});
test('Gemini recibe solo fuentes elegidas y rechaza citas inventadas contando el consumo',async()=>{
 const sources=[{id:'one',fileId:'private',name:'private-name.txt',mimeType:'text/plain',text:'No presenta alergias conocidas.',date:'2026-12-01',authorized:true,createdAt:'now'}];let quote=sources[0].text;let usage=0;
 const transport=(async(_url:any,options:any)=>{const body=JSON.parse(options.body);assert.equal(JSON.stringify(body).includes('private-name'),false);assert.deepEqual(JSON.parse(body.contents[0].parts[0].text),[{sourceId:'one',date:'2026-12-01',text:sources[0].text}]);return new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({items:[{section:'Alergias',sourceId:'one',quote}]})}]}}],usageMetadata:{promptTokenCount:10,candidatesTokenCount:4}}));}) as typeof fetch;
 const model=new ClinicalSummarizer(transport);assert.equal((await model.generate(sources,'synthetic-key')).items[0].quote,quote);
 quote='Tiene alergias.';await assert.rejects(()=>model.generate(sources,'synthetic-key',(i,o)=>usage=i+o),/verificación/);assert.equal(usage,14);
});
