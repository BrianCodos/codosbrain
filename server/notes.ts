import type {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {InputError,textField} from './store.ts';
import type {DocumentRecord} from './documents.ts';
export interface Note {id:string;title:string;text:string;fileIds:string[];source:string;createdAt:string;updatedAt:string;version:number;archived:boolean}
export interface NoteView extends Note {files:DocumentRecord[]}
export function notesStore(db:DatabaseSync,owner:string,document:(id:string)=>DocumentRecord){
 db.exec('CREATE TABLE IF NOT EXISTS notes(owner TEXT NOT NULL,id TEXT NOT NULL,key TEXT NOT NULL,hash TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,key))');
 const get=(id:string):Note=>{const r=db.prepare('SELECT payload FROM notes WHERE owner=? AND id=?').get(owner,id);if(!r)throw new InputError('Nota no encontrada.');return JSON.parse(String(r.payload));};
 const validate=(input:{title:string;text?:string;fileIds?:string[]})=>{
  const title=textField(input.title,'Título',180),text=input.text??'',fileIds=input.fileIds??[];
  if(typeof text!=='string'||text.length>12000)throw new InputError('El texto de la nota admite hasta 12000 caracteres.');
  if(!Array.isArray(fileIds)||fileIds.length>3||new Set(fileIds).size!==fileIds.length||fileIds.some(id=>typeof id!=='string'))throw new InputError('Adjunta hasta tres archivos distintos.');
  const size=fileIds.reduce((sum,id)=>sum+document(id).size,0);if(size>12*1024*1024)throw new InputError('Máximo 12 MB de archivos por nota.');
  if(!text.trim()&&!fileIds.length)throw new InputError('Escribe una nota o adjunta un archivo.');return {title,text,fileIds};
 };
 return {get,
  list():Note[]{return db.prepare('SELECT payload FROM notes WHERE owner=? ORDER BY rowid DESC').all(owner).map(r=>JSON.parse(String(r.payload)));},
  create(input:{title:string;text?:string;fileIds?:string[];idempotencyKey:string},source:string):Note{
   const data=validate(input),key=textField(input.idempotencyKey,'Clave',128),hash=createHash('sha256').update(JSON.stringify(data)).digest('hex');
   const prior=db.prepare('SELECT payload,hash FROM notes WHERE owner=? AND key=?').get(owner,key);if(prior){if(prior.hash!==hash)throw new InputError('Clave utilizada con otra nota.');return JSON.parse(String(prior.payload));}
   const now=new Date().toISOString(),note={...data,id:randomUUID(),source:textField(source,'Procedencia',200),createdAt:now,updatedAt:now,version:1,archived:false};db.prepare('INSERT INTO notes VALUES(?,?,?,?,?)').run(owner,note.id,key,hash,JSON.stringify(note));return note;
  },
  edit(id:string,input:{title?:string;text?:string;fileIds?:string[];archived?:boolean;version:number}):Note{
   const current=get(id);if(current.version!==input.version)throw new InputError('La nota cambió. Recarga antes de guardar.');
   if(input.archived!==undefined&&typeof input.archived!=='boolean')throw new InputError('Estado de archivo inválido.');
   const data=validate({...current,...input});const note={...current,...data,archived:input.archived??current.archived,updatedAt:new Date().toISOString(),version:current.version+1};db.prepare('UPDATE notes SET payload=? WHERE owner=? AND id=?').run(JSON.stringify(note),owner,id);return note;
  },
  remove(id:string,version:number){const current=get(id);if(current.version!==version)throw new InputError('La nota cambió.');db.prepare('DELETE FROM notes WHERE owner=? AND id=?').run(owner,id);return {id,deleted:true};},
 };
}
