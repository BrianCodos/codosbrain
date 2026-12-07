import test from 'node:test';import assert from 'node:assert/strict';
import {openStore} from '../server/store.ts';import {CentralAgent} from '../server/agent.ts';
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jG1kAAAAASUVORK5CYII=';
test('web: diez imágenes llegan juntas en orden al modelo; once y duplicados se rechazan sin consumo',async()=>{
 const s=openStore(':memory:');try{s.connectors.configure({apiKey:'synthetic',paidProject:true,dailyLimit:20});s.agent.configure(true,0);
 const files=Array.from({length:11},(_,i)=>s.documents.upload({name:`imagen-${i+1}.png`,mimeType:'image/png',data:png,idempotencyKey:'image-'+i}));let calls=0;
 const agent=new CentralAgent(s,{async generate(input){calls++;const parts=input.contents.at(-1)!.parts;assert.equal(parts.filter(p=>p.inlineData).length,10);assert.deepEqual(parts.filter(p=>p.text?.startsWith("Adjunto ")).map(p=>p.text),Array.from({length:10},(_,i)=>`Adjunto ${i+1} de 10`));for(let i=0;i<10;i++){assert.ok(parts.some(p=>p.text?.includes(files[i].id)));assert.equal(parts.filter(p=>p.inlineData)[i].inlineData.data,png);}return {content:{role:'model',parts:[{text:'Respuesta sintética del transporte.'}]},inputTokens:1,outputTokens:1};}});
 const request={text:'Lee y compara estas diez imágenes',idempotencyKey:'ten',attachmentIds:files.slice(0,10).map(f=>f.id)};
 const result=await agent.send(request,'web');assert.equal(result.attachments?.length,10);assert.equal(result.agent?.status,'complete');await agent.send(request,'web');assert.equal(calls,1);
 await assert.rejects(()=>agent.send({...request,idempotencyKey:'eleven',attachmentIds:files.map(f=>f.id)},'web'),/10|diez/);await assert.rejects(()=>agent.send({...request,idempotencyKey:'duplicate',attachmentIds:[files[0].id,files[0].id]},'web'),/distintos/);assert.equal(calls,1);
 const note=await agent.send({...request,text:'/nota Álbum de prueba',idempotencyKey:'note'},'web');assert.match(note.reply,/Nota guardada/);assert.equal(s.notes.list()[0].fileIds.length,10);
 }finally{s.close();}
});
