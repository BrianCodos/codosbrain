import {createHash} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import {InputError,type openStore} from './store.ts';
import type {CentralAgent} from './agent.ts';
import type {PrivateBotSettings} from './telegram-settings.ts';
import {messageMedia,downloadTelegramMedia,type TelegramMedia} from './telegram-media.ts';

interface ChannelState {enabled:boolean;epoch:number;since:number;offset:number;lastPollAt:string;lastReceivedAt:string;lastSentAt:string;error:string;version:number}
interface Delivery {id:number;epoch:number;text:string;notice?:string;reply?:string[];sent:number;done:boolean;media?:TelegramMedia;attachmentId?:string}
export function telegramDeliveryStore(db:DatabaseSync,owner:string){
 db.exec('CREATE TABLE IF NOT EXISTS telegram_channel(owner TEXT NOT NULL,route TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,route)); CREATE TABLE IF NOT EXISTS telegram_delivery(owner TEXT NOT NULL,route TEXT NOT NULL,id INTEGER NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,route,id))');
 const state=(route:string):ChannelState=>{const row=db.prepare('SELECT payload FROM telegram_channel WHERE owner=? AND route=?').get(owner,route);if(row)return JSON.parse(String(row.payload));const value={enabled:true,epoch:1,since:Math.floor(Date.now()/1000),offset:0,lastPollAt:'',lastReceivedAt:'',lastSentAt:'',error:'',version:0};putState(route,value);return value;};
 const putState=(route:string,value:ChannelState)=>db.prepare('INSERT INTO telegram_channel VALUES(?,?,?) ON CONFLICT(owner,route) DO UPDATE SET payload=excluded.payload').run(owner,route,JSON.stringify(value));
 const put=(route:string,value:Delivery)=>db.prepare('INSERT INTO telegram_delivery VALUES(?,?,?,?) ON CONFLICT(owner,route,id) DO UPDATE SET payload=excluded.payload').run(owner,route,value.id,JSON.stringify(value));
 return {state,putState,put,
  add(route:string,value:Delivery){db.prepare('INSERT OR IGNORE INTO telegram_delivery VALUES(?,?,?,?)').run(owner,route,value.id,JSON.stringify(value));},
  pending(route:string):Delivery[]{return db.prepare("SELECT payload FROM telegram_delivery WHERE owner=? AND route=? AND json_extract(payload,'$.done')=0 ORDER BY id LIMIT 20").all(owner,route).map(r=>JSON.parse(String(r.payload)));},
 };
}
const routeFor=(c:PrivateBotSettings)=>createHash('sha256').update(JSON.stringify([c.token,c.botId,c.userId,c.chatId])).digest('hex');
const splitReply=(text:string)=>{const parts:string[]=[];while(text.length){let end=Math.min(3500,text.length);if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1]))end--;parts.push(text.slice(0,end));text=text.slice(end);}return parts;};
class TelegramError extends Error {delay=15000;constructor(code:number,retry?:number){super(code===409?'Otro receptor o webhook está usando este bot.':code===401?'Telegram rechazó el token. Verifícalo de nuevo.':code===403?'Telegram no permite responder. Abre el bot, desbloquéalo y pulsa Iniciar.':code===429?'Telegram solicitó esperar antes de reintentar.':'No se pudo conectar con Telegram. Se reintentará automáticamente.');if(code===429)this.delay=Math.min(300000,Math.max(15000,(retry??15)*1000));}}

/** One receiver per process. Only newly authorized private messages reach the agent. */
export class TelegramChannel {
 private store:ReturnType<typeof openStore>;private agent:CentralAgent;private transport:typeof fetch;
 private work?:Promise<void>;private stopped=false;private controller?:AbortController;private timer?:ReturnType<typeof setTimeout>;private retryAt=0;private healthyRoute='';private notify:(message:string)=>void;
 constructor(store:ReturnType<typeof openStore>,agent:CentralAgent,transport:typeof fetch=fetch,notify:(message:string)=>void=()=>{}){this.store=store;this.agent=agent;this.transport=transport;this.notify=notify;}
 private config(){const c=this.store.connectors.telegram.load();return c?.token&&c.verifiedAt&&c.botId&&c.userId&&c.chatId===c.userId?c:undefined;}
 status(){const c=this.config(),s=c?this.store.telegramDelivery.state(routeFor(c)):undefined;return {receiverEnabled:s?.enabled??true,receiving:!!c&&!!s?.enabled&&!this.stopped&&this.healthyRoute===routeFor(c)&&!s.error,lastPollAt:s?.lastPollAt??'',lastReceivedAt:s?.lastReceivedAt??'',lastSentAt:s?.lastSentAt??'',channelError:s?.error??'',channelVersion:s?.version??0};}
 configure(enabled:boolean,version:number){const c=this.config();if(!c)throw new InputError('Completa y verifica los parámetros del bot.');const route=routeFor(c),s=this.store.telegramDelivery.state(route);if(typeof enabled!=='boolean'||version!==s.version)throw new InputError('El estado del canal cambió. Recarga.');this.store.telegramDelivery.putState(route,{...s,enabled,epoch:s.epoch+1,since:Math.floor(Date.now()/1000),error:'',version:s.version+1});this.healthyRoute='';this.controller?.abort();this.retryAt=0;return this.status();}
 start(){if(this.timer||this.stopped)return;const tick=async()=>{await this.run();if(!this.stopped){this.timer=setTimeout(()=>void tick(),2000);this.timer.unref();}};this.timer=setTimeout(()=>void tick(),0);this.timer.unref();}
 async stop(){this.stopped=true;if(this.timer)clearTimeout(this.timer);this.controller?.abort();await this.work;}
 run(){if(this.work)return this.work;const work=this.cycle();this.work=work;return work.finally(()=>{if(this.work===work)this.work=undefined;});}
 private async api(c:PrivateBotSettings,method:'getUpdates'|'sendMessage'|'getFile',body:object,parentSignal?:AbortSignal){
  if(!parentSignal)this.controller=new AbortController();const signal=AbortSignal.any([parentSignal??this.controller!.signal,AbortSignal.timeout(method==='getUpdates'?30000:15000)]);
  try {const response=await this.transport(`https://api.telegram.org/bot${c.token}/${method}`,{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const result=await response.json() as any;if(!response.ok||result.ok!==true)throw new TelegramError(result.error_code??response.status,result.parameters?.retry_after);return result.result;}
  catch(error){if(error instanceof TelegramError)throw error;throw new TelegramError(0);}
 }
 private async cycle(){
  if(this.stopped||Date.now()<this.retryAt)return;
  let route='';let epoch=0;
  try {
   const c=this.config();if(!c)return;route=routeFor(c);const state=this.store.telegramDelivery.state(route);epoch=state.epoch;if(!state.enabled)return;
   const valid=()=>{const current=this.config(),s=this.store.telegramDelivery.state(route);return !this.stopped&&!!current&&routeFor(current)===route&&s.enabled&&s.epoch===epoch;};
   const patch=(values:Partial<ChannelState>)=>this.store.telegramDelivery.putState(route,{...this.store.telegramDelivery.state(route),...values});
   if(!await this.deliver(c,route,epoch,valid))return;
   const updates=await this.api(c,'getUpdates',{offset:state.offset,limit:20,timeout:20,allowed_updates:['message']});
   if(!valid())return;if(!Array.isArray(updates))throw new TelegramError(0);
   this.store.agent.atomic(()=>{
    let offset=state.offset,received=false;
    for(const u of updates){if(!Number.isSafeInteger(u.update_id)||u.update_id<offset)continue;offset=Math.max(offset,u.update_id+1);const m=u.message;
     if(!m||!Number.isSafeInteger(m.date)||m.date<state.since||!Number.isSafeInteger(m.message_id)||m.from?.is_bot!==false||String(m.from?.id)!==c.userId||m.chat?.type!=='private'||String(m.chat.id)!==c.chatId)continue;
     const text=typeof m.text==='string'?m.text.trim():typeof m.caption==='string'?m.caption.trim():'';
     let notice:string|undefined,media:TelegramMedia|undefined;
     if(m.forward_origin||m.forward_date)notice='Recibí un mensaje reenviado. Escribe con tus palabras qué quieres que haga con esa información.';
     else try{media=messageMedia(m);}catch(error){notice=error instanceof InputError?error.message:'Archivo no admitido.';}
     if(!notice&&!text&&!media)notice='Puedes enviar texto, imágenes y audios para tus notas.';
     if(text.length>4000)notice='El mensaje supera 4000 caracteres. Divídelo en varios mensajes.';
     this.store.telegramDelivery.add(route,{id:u.update_id,epoch,text:notice?'':text,notice,media:notice?undefined:media,sent:0,done:false});received=true;
    }
    patch({offset,lastPollAt:new Date().toISOString(),error:'',...(received?{lastReceivedAt:new Date().toISOString()}:{} )});
   });
   if(this.healthyRoute!==route)this.notify('Telegram · recepción activa');this.healthyRoute=route;
   await this.deliver(c,route,epoch,valid);
  }catch(error){if(route&&!this.stopped&&this.store.telegramDelivery.state(route).epoch===epoch){const safe=error instanceof TelegramError?error:new TelegramError(0);this.retryAt=Date.now()+safe.delay;const s=this.store.telegramDelivery.state(route);this.store.telegramDelivery.putState(route,{...s,error:safe.message});this.healthyRoute='';this.notify('Telegram · '+safe.message);}}
 }
 private async deliver(c:PrivateBotSettings,route:string,epoch:number,valid:()=>boolean){
  for(const delivery of this.store.telegramDelivery.pending(route)){
   if(!valid())return false;
   if(delivery.epoch!==epoch){this.store.telegramDelivery.put(route,{...delivery,done:true});continue;}
   if(!delivery.reply){
    if(this.agent.status().running)return false;
    let reply=delivery.notice;
    if(!reply&&delivery.media&&!delivery.attachmentId){
     try{
      this.controller=new AbortController();const signal=AbortSignal.any([this.controller.signal,AbortSignal.timeout(20000)]);
      const data=await downloadTelegramMedia(c.token,delivery.media,()=>this.api(c,'getFile',{file_id:delivery.media!.fileId},signal),this.transport,signal);
      if(!valid())return false;
      delivery.attachmentId=this.store.documents.upload({name:delivery.media.name,mimeType:delivery.media.mimeType,data,idempotencyKey:`tg-file:${c.botId}:${c.userId}:${delivery.id}`}).id;this.store.telegramDelivery.put(route,delivery);
     }catch(error){if(error instanceof InputError)reply=error.message;else throw error;}
    }
    if(!reply&&/^\/(?:start|help|ayuda)(?:@\w+)?(?:\s.*)?$/i.test(delivery.text))reply='Estoy conectado a CodosBrain. Puedes consultar tu información y pedirme crear, editar o borrar registros. Si falta claridad, te preguntaré. Usa /nota seguido de tu texto para guardarlo en Notas. Las fotos y audios se guardan allí con su original. Usa /finanzas, /agenda, /memoria, /notas o /todo para cambiar el enfoque.';
    if(!reply){try{const result=await this.agent.send({text:delivery.media?'/nota '+(delivery.text||(delivery.media.mimeType.startsWith('audio/')?'Nota de voz':'Imagen o archivo recibido')):delivery.text,attachmentIds:delivery.attachmentId?[delivery.attachmentId]:[],idempotencyKey:`tg:${c.botId}:${c.userId}:${delivery.id}`},'telegram',valid);reply=result.reply;}catch(error){reply=error instanceof InputError?error.message:'No pude completar la consulta. Inténtalo de nuevo.';}}
    delivery.reply=splitReply(reply||'No se obtuvo una respuesta. Inténtalo de nuevo.');this.store.telegramDelivery.put(route,delivery);
   }
   while(delivery.sent<delivery.reply.length){if(!valid())return false;await this.api(c,'sendMessage',{chat_id:c.chatId,text:delivery.reply[delivery.sent],link_preview_options:{is_disabled:true}});delivery.sent++;this.store.telegramDelivery.put(route,delivery);const state=this.store.telegramDelivery.state(route);this.store.telegramDelivery.putState(route,{...state,lastSentAt:new Date().toISOString(),error:''});this.notify('Telegram · respuesta entregada');}
   delivery.done=true;this.store.telegramDelivery.put(route,delivery);
  }
  return true;
 }
}
