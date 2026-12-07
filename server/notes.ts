import {maxAttachments,maxMessageAttachmentBytes} from '../shared/attachment-limits.ts';
import type {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {InputError,textField} from './store.ts';
import type {DocumentRecord} from './documents.ts';
import {isNoteFormat, type NoteFormat} from '../shared/note-format.ts';
export interface Note {format?:NoteFormat;id:string;title:string;text:string;fileIds:string[];source:string;createdAt:string;updatedAt:string;version:number;archived:boolean}
export interface NoteView extends Note {files:DocumentRecord[]}
export function notesStore(db:DatabaseSync,owner:string,document:(id:string)=>DocumentRecord){
 db.exec('CREATE TABLE IF NOT EXISTS notes(owner TEXT NOT NULL,id TEXT NOT NULL,key TEXT NOT NULL,hash TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,key))');
 db.exec(`CREATE TABLE IF NOT EXISTS note_shares(owner TEXT NOT NULL,note TEXT NOT NULL,token TEXT UNIQUE NOT NULL,PRIMARY KEY(owner,note));
   CREATE TRIGGER IF NOT EXISTS revoke_archived_note AFTER UPDATE OF payload ON notes WHEN json_extract(NEW.payload,'$.archived')=1
   BEGIN DELETE FROM note_shares WHERE owner=NEW.owner AND note=NEW.id; END;
   CREATE TRIGGER IF NOT EXISTS revoke_removed_note AFTER DELETE ON notes
   BEGIN DELETE FROM note_shares WHERE owner=OLD.owner AND note=OLD.id; END;`);
 const sharePath=(id:string)=>{
   const row=db.prepare('SELECT token FROM note_shares WHERE owner=? AND note=?').get(owner,id);
   return row ? '/s/notas/'+row.token : null;
 };
 const get=(id:string):Note=>{const r=db.prepare('SELECT payload FROM notes WHERE owner=? AND id=?').get(owner,id);if(!r)throw new InputError('Nota no encontrada.');return JSON.parse(String(r.payload));};
 const validate=(input:{title:string;text?:string;fileIds?:string[];format?:unknown})=>{
  const title=textField(input.title,'Título',180),text=input.text??'',fileIds=input.fileIds??[];
  if(typeof text!=='string'||text.length>12000)throw new InputError('El texto de la nota admite hasta 12000 caracteres.');
  if(!Array.isArray(fileIds)||fileIds.length>maxAttachments||new Set(fileIds).size!==fileIds.length||fileIds.some(id=>typeof id!=='string'))throw new InputError('Adjunta hasta 10 archivos distintos.');
  const size=fileIds.reduce((sum,id)=>sum+document(id).size,0);if(size>maxMessageAttachmentBytes)throw new InputError('Máximo 12 MB de archivos por nota.');
  if(!text.trim()&&!fileIds.length)throw new InputError('Escribe una nota o adjunta un archivo.');const format=input.format;
   if(format!==undefined&&!isNoteFormat(format,text.length))throw new InputError('Formato de nota inválido.');
   return {title,text,fileIds,...(format ? {format:{size:format.size,align:format.align,marks:format.marks}} : {})};
 };
 return {get,
  shareStatus(id:string){get(id);return {path:sharePath(id)};},
  setShare(id:string,enabled:boolean){
   const note=get(id);
   if(typeof enabled!=='boolean'||(enabled && note.archived))throw new InputError('Selecciona una nota activa y un permiso válido.');
   if(enabled)db.prepare('INSERT INTO note_shares(owner,note,token) VALUES(?,?,?) ON CONFLICT(owner,note) DO NOTHING').run(owner,id,randomBytes(32).toString('hex'));
   else db.prepare('DELETE FROM note_shares WHERE owner=? AND note=?').run(owner,id);
   return {path:sharePath(id)};
  },
  fromShare(token:string):Note|undefined{
   const row=db.prepare('SELECT n.payload FROM notes n JOIN note_shares s ON s.note=n.id AND s.owner=n.owner WHERE s.owner=? AND s.token=?').get(owner,token);
   if(row){const note:Note=JSON.parse(String(row.payload));if(!note.archived)return note;}
  },
  list():Note[]{return db.prepare('SELECT payload FROM notes WHERE owner=? ORDER BY rowid DESC').all(owner).map(r=>JSON.parse(String(r.payload)));},
  create(input:{title:string;text?:string;fileIds?:string[];format?:unknown;idempotencyKey:string},source:string):Note{
   const data=validate(input),key=textField(input.idempotencyKey,'Clave',128),hash=createHash('sha256').update(JSON.stringify(data)).digest('hex');
   const prior=db.prepare('SELECT payload,hash FROM notes WHERE owner=? AND key=?').get(owner,key);if(prior){if(prior.hash!==hash)throw new InputError('Clave utilizada con otra nota.');return JSON.parse(String(prior.payload));}
   const now=new Date().toISOString(),note={...data,id:randomUUID(),source:textField(source,'Procedencia',200),createdAt:now,updatedAt:now,version:1,archived:false};db.prepare('INSERT INTO notes VALUES(?,?,?,?,?)').run(owner,note.id,key,hash,JSON.stringify(note));return note;
  },
  edit(id:string,input:{title?:string;text?:string;fileIds?:string[];format?:unknown;archived?:boolean;version:number}):Note{
   const current=get(id);if(current.version!==input.version)throw new InputError('La nota cambió. Recarga antes de guardar.');
   if(input.archived!==undefined&&typeof input.archived!=='boolean')throw new InputError('Estado de archivo inválido.');
   const format=input.format ?? (input.text===undefined || input.text===current.text ? current.format : undefined);
   const data=validate({...current,...input,format});const note={...current,format:undefined,...data,archived:input.archived??current.archived,updatedAt:new Date().toISOString(),version:current.version+1};db.prepare('UPDATE notes SET payload=? WHERE owner=? AND id=?').run(JSON.stringify(note),owner,id);return note;
  },
  remove(id:string,version:number){const current=get(id);if(current.version!==version)throw new InputError('La nota cambió.');db.prepare('DELETE FROM notes WHERE owner=? AND id=?').run(owner,id);return {id,deleted:true};},
 };
}
