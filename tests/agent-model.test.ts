import test from 'node:test';
import assert from 'node:assert/strict';
import { GeminiAgent } from '../server/agent-model.ts';

test('Gemini adapter uses function declarations and preserves complete signed model parts',async()=>{
 let request:any;
 const content={role:'model',parts:[{functionCall:{name:'get_summary',args:{},id:'call1'},thoughtSignature:'signed-part'}]};
 const model=new GeminiAgent(async(url,init)=>{assert.match(String(url),/generativelanguage.googleapis.com/);request=JSON.parse(String(init?.body));assert.equal((init?.headers as any)['x-goog-api-key'],'synthetic-key');return new Response(JSON.stringify({candidates:[{finishReason:'STOP',content}],usageMetadata:{promptTokenCount:10,candidatesTokenCount:3}}));});
 const result=await model.generate({system:'instruction',contents:[{role:'user',parts:[{text:'Consulta'}]}],apiKey:'synthetic-key',timeoutMs:20000});
 assert.deepEqual(result.content,content);assert.ok(request.tools[0].functionDeclarations.length>0);assert.equal(result.inputTokens,10);
 const blocked=new GeminiAgent(async()=>new Response(JSON.stringify({candidates:[{finishReason:'SAFETY'}]})));
 await assert.rejects(()=>blocked.generate({system:'x',contents:[],apiKey:'synthetic',timeoutMs:1000}),/incompleta/);
});
