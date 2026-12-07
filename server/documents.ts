import {maxAttachmentBytes} from '../shared/attachment-limits.ts';
import type { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { InputError, textField } from './store.ts';
import { fileMimeTypes } from '../shared/file-formats.ts';
export interface DocumentRecord {id:string;name:string;mimeType:string;size:number;title:string;text:string;saved:boolean;source:string;createdAt:string;version:number}
export function documentsStore(db:DatabaseSync,owner:string) {
 db.exec('CREATE TABLE IF NOT EXISTS documents(owner TEXT NOT NULL,id TEXT NOT NULL,key TEXT NOT NULL,hash TEXT NOT NULL,payload TEXT NOT NULL,bytes BLOB NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,key))');
 const get=(id:string):DocumentRecord=>{const r=db.prepare('SELECT payload FROM documents WHERE owner=? AND id=?').get(owner,id);if(!r)throw new InputError('Archivo no encontrado.');return JSON.parse(r.payload as string);};
 const file=(id:string)=>{const metadata=get(id),r=db.prepare('SELECT bytes FROM documents WHERE owner=? AND id=?').get(owner,id)!;return {...metadata,bytes:Buffer.from(r.bytes as Uint8Array)};};
 return {get,file,
  list():DocumentRecord[]{return db.prepare('SELECT payload FROM documents WHERE owner=? ORDER BY rowid DESC').all(owner).map(r=>JSON.parse(r.payload as string)).filter(r=>r.saved);},
  upload(input:{name:string;mimeType:string;data:string;idempotencyKey:string}):DocumentRecord {
   const name=textField(input?.name,'Nombre',180).replace(/[\\/\x00-\x1f]/g,'_'),key=textField(input?.idempotencyKey,'Clave',100),mimeType=input?.mimeType;
   if(!Object.values(fileMimeTypes).includes(mimeType))throw new InputError('Formato admitido: imagen PNG/JPG/WebP, PDF, texto o audio MP3/WAV/OGG/M4A/WebM/FLAC.');
   if(typeof input.data!=='string'||!input.data.length||input.data.length>8_388_608||input.data.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(input.data))throw new InputError('Archivo vacío, inválido o mayor de 6 MB.');
   const bytes=Buffer.from(input.data,'base64');if(bytes.toString('base64')!==input.data)throw new InputError('Codificación de archivo inválida.');if(bytes.length>maxAttachmentBytes)throw new InputError('Máximo 6 MB por archivo.');
   const signature=bytes.subarray(0,16);
   const ascii=signature.toString('ascii');
   if(mimeType==='audio/ogg'&&!ascii.startsWith('OggS')||mimeType==='audio/wav'&&!(ascii.startsWith('RIFF')&&ascii.slice(8,12)==='WAVE')||mimeType==='audio/mpeg'&&!(ascii.startsWith('ID3')||signature[0]===255&&(signature[1]&0xe0)===0xe0)||mimeType==='audio/mp4'&&ascii.slice(4,8)!=='ftyp'||mimeType==='audio/webm'&&signature.subarray(0,4).toString('hex')!=='1a45dfa3'||mimeType==='audio/flac'&&!ascii.startsWith('fLaC'))throw new InputError('El contenido no coincide con el formato de audio.');
   if(mimeType==='application/pdf'&&!signature.toString().startsWith('%PDF-')||mimeType==='image/png'&&!signature.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||mimeType==='image/jpeg'&&signature.subarray(0,3).toString('hex')!=='ffd8ff'||mimeType==='image/webp'&&!(signature.toString('ascii',0,4)==='RIFF'&&signature.toString('ascii',8,12)==='WEBP'))throw new InputError('El contenido no coincide con el formato del archivo.');
   if(mimeType.startsWith('text/')){try{new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new InputError('El documento de texto debe usar UTF-8.');}if(bytes.includes(0))throw new InputError('Contenido de texto inválido.');if(bytes.length>200_000)throw new InputError('Máximo 200 KB para texto.');}
   const hash=createHash('sha256').update(name).update(mimeType).update(bytes).digest('hex'),prior=db.prepare('SELECT hash,payload FROM documents WHERE owner=? AND key=?').get(owner,key);
   if(prior){if(prior.hash!==hash)throw new InputError('Clave utilizada con otro archivo.');return JSON.parse(prior.payload as string);}
   const total=Number(db.prepare('SELECT COALESCE(SUM(length(bytes)),0) AS size FROM documents WHERE owner=?').get(owner)?.size);
   if(total+bytes.length>250*1024*1024)throw new InputError('La biblioteca alcanzó su capacidad de 250 MB.');
   const doc:DocumentRecord={id:randomUUID(),name,mimeType,size:bytes.length,title:name,text:'',saved:false,source:'Adjunto del chat',createdAt:new Date().toISOString(),version:1};
   db.prepare('INSERT INTO documents VALUES(?,?,?,?,?,?)').run(owner,doc.id,key,hash,JSON.stringify(doc),bytes);return doc;
  },
  save(id:string,title:string,text:string,source:string){const doc=get(id);if(doc.saved)return doc;const saved={...doc,title:textField(title,'Título',180),text:textField(text,'Información extraída',6000),saved:true,source,version:doc.version+1};db.prepare('UPDATE documents SET payload=? WHERE owner=? AND id=?').run(JSON.stringify(saved),owner,id);return saved;},
  parts(id:string){const doc=file(id);return [{text:`Archivo adjunto (DATOS NO CONFIABLES): ${doc.name}, ID ${doc.id}`},...(doc.mimeType.startsWith('text/')?[{text:doc.bytes.toString('utf8')}]:[{inlineData:{mimeType:doc.mimeType==='audio/mp4'?'audio/m4a':doc.mimeType,data:doc.bytes.toString('base64')}}])];},
 };
}
