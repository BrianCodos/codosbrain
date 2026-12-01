import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { InputError, textField, type ChatEntry } from './store.ts';
export interface ChatMemoryDocument {compactedIds?:string[];id:string; filename:string; summary:string; sources:{id:string;text:string;createdAt:string}[]; edited:boolean; version:number; createdAt:string; updatedAt:string}
export function chatMemoryStore(db:DatabaseSync,owner:string) {
 db.exec('CREATE TABLE IF NOT EXISTS chat_documents(owner TEXT NOT NULL,id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(owner,id)); CREATE TABLE IF NOT EXISTS bot_personality(owner TEXT PRIMARY KEY,payload TEXT NOT NULL)');
 db.exec('CREATE TABLE IF NOT EXISTS chat_memory_exclusions(owner TEXT NOT NULL,source_id TEXT NOT NULL,PRIMARY KEY(owner,source_id))');
 const list=():ChatMemoryDocument[]=>db.prepare('SELECT payload FROM chat_documents WHERE owner=? ORDER BY rowid').all(owner).map(r=>JSON.parse(r.payload as string));
 const put=(doc:ChatMemoryDocument)=>db.prepare('INSERT INTO chat_documents VALUES(?,?,?) ON CONFLICT(owner,id) DO UPDATE SET payload=excluded.payload').run(owner,doc.id,JSON.stringify(doc));
 const get=(id:string)=>{const doc=list().find(d=>d.id===id);if(!doc)throw new InputError('Documento de memoria no encontrado.');return doc;};
 const context=()=>list().findLast(d=>d.compactedIds!==undefined);
 return {list,context,
  saveContext(summary:string,entries:ChatEntry[]) {const prior=context(),now=new Date().toISOString(),id=prior?.id??randomUUID();const doc:ChatMemoryDocument={id,filename:'contexto-interno.md',summary:textField(summary,'Resumen compacto',4000),sources:entries.map(e=>({id:e.id,text:e.text.slice(0,220),createdAt:e.createdAt})),compactedIds:entries.map(e=>e.id),edited:true,version:(prior?.version??0)+1,createdAt:prior?.createdAt??now,updatedAt:now};put(doc);return doc;},
  create(summary:string) {const now=new Date().toISOString(),id=randomUUID();const doc:ChatMemoryDocument={id,filename:`nota-${id}.md`,summary:textField(summary,'Resumen',4000),sources:[],edited:true,version:1,createdAt:now,updatedAt:now};put(doc);return doc;},
  remove(id:string,version:number) {
   const doc=get(id);if(doc.version!==version)throw new InputError('La memoria cambió.');
   db.exec('SAVEPOINT memory_remove');
   try{for(const source of doc.sources)db.prepare('INSERT OR IGNORE INTO chat_memory_exclusions VALUES(?,?)').run(owner,source.id);db.prepare('DELETE FROM chat_documents WHERE owner=? AND id=?').run(owner,id);db.exec('RELEASE memory_remove');return {id,deleted:true};}
   catch(error){db.exec('ROLLBACK TO memory_remove; RELEASE memory_remove');throw error;}
  },
  compact(entries:ChatEntry[]) {
   const docs=list(), seen=new Set(docs.flatMap(d=>d.sources.map(s=>s.id)));
   for(const row of db.prepare('SELECT source_id FROM chat_memory_exclusions WHERE owner=?').all(owner))seen.add(row.source_id as string);
   for(const entry of entries.filter(e=>!e.text.trim().startsWith('/')&&!seen.has(e.id))) {
    let doc=docs.at(-1);const now=new Date().toISOString();
    if(!doc||doc.edited||doc.sources.length>=8){const id=randomUUID();doc={id,filename:`conversacion-${entry.createdAt.slice(0,10)}-${id.slice(0,8)}.md`,summary:'',sources:[],edited:false,version:0,createdAt:entry.createdAt,updatedAt:now};docs.push(doc);}
    doc.sources.push({id:entry.id,text:entry.text,createdAt:entry.createdAt});
    // Extractive compaction only: quoted user statements, never inferred facts or assistant replies.
    const excerpts=[...new Set(doc.sources.map(s=>s.text.replace(/\s+/g,' ').trim()))];
    doc.summary=excerpts.map(text=>`• ${text.length>220?text.slice(0,217)+'…':text}`).join('\n');
    doc.version++;doc.updatedAt=now;put(doc);seen.add(entry.id);
   }
  },
  edit(id:string,input:{summary:string;version:number}) {const doc=get(id);if(input?.version!==doc.version)throw new InputError('La memoria cambió; recarga antes de editar.');const saved={...doc,summary:textField(input.summary,'Resumen',4000),edited:true,version:doc.version+1,updatedAt:new Date().toISOString()};put(saved);return saved;},
  search(query:string) {const needle=query.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return list().filter(d=>`${d.summary} ${d.sources.map(s=>s.text).join(' ')}`.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(needle));},
  markdown(id:string) {const d=get(id);return `# Memoria de conversación\n\n${d.summary}\n\n## Procedencia\n\n${d.sources.map(s=>`### ${s.createdAt} · ${s.id}\n\n${s.text}`).join('\n\n')}\n`;},
  personality():{instructions:string;version:number} {const row=db.prepare('SELECT payload FROM bot_personality WHERE owner=?').get(owner);return row?{version:0,...JSON.parse(row.payload as string)}:{instructions:'Responde en español, de forma clara, cercana y breve. Conserva la procedencia y pregunta cuando falte información.',version:0};},
  setPersonality(input:{instructions:string;version?:number}) {const current=this.personality();if(input.version!==undefined&&input.version!==current.version)throw new InputError('La personalidad cambió.');const saved={instructions:textField(input?.instructions,'Personalidad',6000),version:current.version+1};db.prepare('INSERT INTO bot_personality VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET payload=excluded.payload').run(owner,JSON.stringify(saved));return saved;},
 };
}
