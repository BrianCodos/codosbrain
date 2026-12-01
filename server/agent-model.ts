import { InputError } from './store.ts';
import { GEMINI_MODEL } from './connectors-store.ts';
import { agentDeclarations } from './agent-tools.ts';

export interface ModelContent {role:'user'|'model';parts:any[]}
export interface ModelInput {tools?:boolean;system:string;contents:ModelContent[];apiKey:string;timeoutMs:number}
export interface ModelResult {content:ModelContent;inputTokens:number;outputTokens:number}
export interface AgentModel {generate(input:ModelInput):Promise<ModelResult>}
export class GeminiAgent implements AgentModel {
  private transport:typeof fetch;
  constructor(transport:typeof fetch=fetch){this.transport=transport;}
  async generate(input:ModelInput):Promise<ModelResult> {
    let response:Response;
    try {response=await this.transport(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(input.timeoutMs),headers:{'Content-Type':'application/json','x-goog-api-key':input.apiKey},
      body:JSON.stringify({systemInstruction:{parts:[{text:input.system}]},contents:input.contents,...(input.tools===false?{}:{tools:[{functionDeclarations:agentDeclarations}],toolConfig:{functionCallingConfig:{mode:'AUTO'}}}),generationConfig:{maxOutputTokens:2500}}),
    });}catch{throw new InputError('No se pudo contactar con Gemini dentro del tiempo disponible.');}
    if(!response.ok)throw new InputError(response.status===429?'Gemini alcanzó su cuota. Inténtalo más tarde.':'Gemini rechazó la solicitud. Revisa la configuración del proveedor.');
    try {
      const text=await response.text();if(text.length>1_000_000)throw new Error();
      const data=JSON.parse(text),candidate=data.candidates?.[0];
      if(candidate?.finishReason!=='STOP'||candidate.content?.role!=='model'||!Array.isArray(candidate.content.parts)||!candidate.content.parts.length||candidate.content.parts.length>20)throw new Error();
      const tokens=(value:any)=>Number.isSafeInteger(value)&&value>=0?value:0;
      // Keep thoughtSignature and function-call IDs intact across tool round trips.
      return {content:candidate.content,inputTokens:tokens(data.usageMetadata?.promptTokenCount),outputTokens:tokens(data.usageMetadata?.candidatesTokenCount)+tokens(data.usageMetadata?.thoughtsTokenCount)};
    }catch{throw new InputError('Gemini devolvió una respuesta incompleta. No se aplicaron cambios.');}
  }
}
