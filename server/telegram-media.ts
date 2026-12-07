import {maxAttachmentBytes} from '../shared/attachment-limits.ts';
import {InputError} from './store.ts';
import {mimeForName,fileMimeTypes} from '../shared/file-formats.ts';
export interface TelegramMedia {fileId:string;name:string;mimeType:string;size?:number}
export function messageMedia(message:any):TelegramMedia|undefined{
 const photo=Array.isArray(message.photo)?[...message.photo].sort((a,b)=>(b.width*b.height||0)-(a.width*a.height||0)||(b.file_size??0)-(a.file_size??0))[0]:undefined;
 const file=photo??message.voice??message.audio??message.document;if(!file)return;
 if(typeof file.file_id!=='string'||file.file_id.length>512)throw new InputError('Identificador de archivo inválido.');
 const raw=String(file.mime_type??'').split(';')[0].trim().toLowerCase();
 const normalized=({'audio/m4a':'audio/mp4','audio/x-m4a':'audio/mp4','audio/mp3':'audio/mpeg','audio/x-wav':'audio/wav','audio/opus':'audio/ogg'} as Record<string,string>)[raw]??raw;
 const voiceMime=normalized||'audio/ogg';
 const voiceExtension=({'audio/ogg':'ogg','audio/mpeg':'mp3','audio/mp4':'m4a'} as Record<string,string>)[voiceMime];
 if(message.voice&&!photo&&!voiceExtension)throw new InputError('Formato de nota de voz no admitido. Envía OGG/Opus, MP3 o M4A.');
 let name=photo?'foto.jpg':message.voice?'nota-de-voz.'+voiceExtension:typeof file.file_name==='string'?file.file_name:'';
 const mimeType=photo?'image/jpeg':message.voice?voiceMime:mimeForName(name)??normalized;
 if(!Object.values(fileMimeTypes).includes(mimeType))throw new InputError('Formato de archivo no admitido. Envía una imagen, audio, PDF o texto.');
 if(!name)name='archivo.'+(Object.entries(fileMimeTypes).find(([,mime])=>mime===mimeType)?.[0]??'bin');
 if(file.file_size!==undefined&&(!Number.isSafeInteger(file.file_size)||file.file_size<=0||file.file_size>maxAttachmentBytes))throw new InputError('El archivo supera 6 MB o tiene un tamaño inválido.');
 return {fileId:file.file_id,name:name.slice(0,180),mimeType,size:file.file_size};
}
export async function downloadTelegramMedia(token:string,media:TelegramMedia,getFile:()=>Promise<any>,transport:typeof fetch,signal:AbortSignal){
 const file=await getFile(),path=file?.file_path;
 if(typeof path!=='string'||path.length>500||!path.split('/').every(part=>/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(part))||file.file_size>maxAttachmentBytes)throw new InputError('No pude descargar ese archivo. Reenvíalo en un formato admitido de hasta 6 MB.');
 const response=await transport(`https://api.telegram.org/file/bot${token}/${path}`,{redirect:'error',signal});
 if(!response.ok||!response.body)throw new InputError('No pude descargar el archivo de Telegram. Vuelve a enviarlo.');
 if(Number(response.headers.get('content-length'))>maxAttachmentBytes){await response.body.cancel();throw new InputError('Máximo 6 MB por archivo.');}
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>maxAttachmentBytes)throw new InputError('Máximo 6 MB por archivo.');chunks.push(value);}}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 return Buffer.concat(chunks).toString('base64');
}
