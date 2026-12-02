import {useEffect,useRef,useState} from 'react';
import {Plus,Paperclip,StickyNote} from 'lucide-react';
import type {NoteView} from '../server/notes.ts';
import type {DocumentRecord} from '../server/documents.ts';
import {attachmentAccept} from '../shared/file-formats.ts';
import {request,pendingKey} from './api.ts';
import {readChatFile} from './documents.tsx';
import {Button,Surface,EmptyState,Badge} from './ui.tsx';
import {PageToolbar} from './page-toolbar.tsx';

export function Notes({page,revision,onChat}:{page:string;revision:number;onChat:(note:NoteView)=>void}){
 const [rows,setRows]=useState<NoteView[]>([]),[query,setQuery]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [editing,setEditing]=useState<NoteView|null|undefined>(),[title,setTitle]=useState(''),[text,setText]=useState(''),[files,setFiles]=useState<DocumentRecord[]>([]);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{let active=true,inFlight=false;async function load(){if(inFlight)return;inFlight=true;try{const notes=await request<NoteView[]>('/notes');if(active)setRows(notes);}catch(e){if(active)setError((e as Error).message);}finally{inFlight=false;}}
  void load();const timer=setInterval(()=>{if(document.visibilityState!=='hidden')void load();},10000);window.addEventListener('focus',load);return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',load);};
 },[revision]);
 const refresh=async()=>setRows(await request<NoteView[]>('/notes'));
 async function run(work:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await work();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 function edit(note:NoteView|null){setEditing(note);setTitle(note?.title??'');setText(note?.text??'');setFiles(note?.files??[]);setError('');setNotice('');}
 async function save(){const body={title,text,fileIds:files.map(f=>f.id)};
  if(editing)await request('/notes/'+editing.id,{...body,version:editing.version},'PATCH');
  else{const pending=pendingKey('/notes',body);await request('/notes',{...body,idempotencyKey:pending.key});pending.complete();}
  setEditing(undefined);await refresh();setNotice('Nota guardada.');
 }
 async function upload(selected:File[]){if(files.length+selected.length>3)throw Error('Puedes adjuntar hasta tres archivos por nota.');if(selected.reduce((n,f)=>n+f.size,files.reduce((n,f)=>n+f.size,0))>12*1024*1024)throw Error('Los adjuntos pueden sumar hasta 12 MB.');
  for(const file of selected){const saved=await request<DocumentRecord>('/chat/attachments',await readChatFile(file));setFiles(previous=>[...previous,saved]);}
 }
 const filtered=rows.filter(note=>note.archived===(page==='Archivadas')&&(page==='Imágenes'?note.files.some(f=>f.mimeType.startsWith('image/')):page==='Audio'?note.files.some(f=>f.mimeType.startsWith('audio/')):page==='Texto'?Boolean(note.text):true)&&`${note.title} ${note.text} ${note.files.map(f=>f.name).join(' ')}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es')));
 return <section className="notes-workspace" aria-label="Biblioteca de notas">
  <PageToolbar label="Notas" filters={<input type="search" aria-label="Buscar notas" placeholder="Buscar notas…" value={query} onChange={e=>setQuery(e.target.value)}/> }><Button icon={<Plus size={16}/>} disabled={busy} onClick={()=>edit(null)}>Nueva nota</Button></PageToolbar>
  {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="notice">{notice}</p>}
  {editing!==undefined&&<Surface className="note-editor"><form onSubmit={e=>{e.preventDefault();void run(save);}}>
   <h2>{editing?'Editar nota':'Nueva nota'}</h2>
   <label>Título<input value={title} onChange={e=>setTitle(e.target.value)} maxLength={180} required disabled={busy}/></label>
   <label>Texto<textarea value={text} onChange={e=>setText(e.target.value)} maxLength={12000} rows={5} disabled={busy} placeholder="Una idea, algo que quieres conservar…"/></label>
   <input ref={input} type="file" hidden multiple accept={attachmentAccept} aria-label="Archivos de la nota" disabled={busy} onChange={e=>{const selected=Array.from(e.target.files??[]);e.target.value='';if(selected.length)void run(()=>upload(selected));}}/>
   {files.length>0&&<ul className="chat-attachments">{files.map(file=><li key={file.id}><span>{file.name}</span><Button type="button" variant="ghost" size="sm" aria-label={'Quitar '+file.name} disabled={busy} onClick={()=>setFiles(previous=>previous.filter(f=>f.id!==file.id))}>×</Button></li>)}</ul>}
   <small className="muted">Texto, imágenes, audio o documentos. Hasta 3 archivos, 6 MB cada uno y 12 MB en total.</small>
   <div className="note-actions"><Button type="button" variant="secondary" icon={<Paperclip size={16}/>} disabled={busy||files.length>=3} onClick={()=>input.current?.click()}>Adjuntar</Button><Button type="submit" busy={busy} disabled={!title.trim()||!text.trim()&&!files.length}>Guardar nota</Button><Button type="button" variant="ghost" disabled={busy} onClick={()=>setEditing(undefined)}>Cancelar</Button></div>
  </form></Surface>}
  {!filtered.length&&<EmptyState icon={<StickyNote/>} title={query?'No hay notas que coincidan':'Todavía no hay notas aquí'}>Crea una nota, usa /nota o adjunta un archivo al chat o Telegram y pide guardarlo aquí.</EmptyState>}
  <div className="notes-grid">{filtered.map(note=><Surface as="article" className="note-card" key={note.id}>
   <div className="note-heading"><h2>{note.title}</h2><Badge>{note.source.startsWith('Telegram')?'Telegram':note.source.startsWith('Chat')?'Chat':'Web'}</Badge></div>
   {note.text&&<p className="note-text">{note.text}</p>}
   {note.files.map(file=>{const url='/api/notes/'+note.id+'/files/'+file.id;return <div className="note-media" key={file.id}>
    {file.mimeType.startsWith('image/')&&<a href={url} target="_blank" rel="noreferrer" aria-label={'Abrir '+file.name}><img src={url} alt={file.name} loading="lazy"/></a>}
    {file.mimeType.startsWith('audio/')&&<audio controls preload="none" src={url} aria-label={'Escuchar '+file.name}/>}
    <a href={url} download={file.name}>{file.name}</a><small className="muted"> · {Math.ceil(file.size/1024)} KB</small>
   </div>;})}
   <small className="muted">{new Date(note.createdAt).toLocaleString('es-CO')}</small>
   <div className="note-actions"><Button variant="ghost" size="sm" disabled={busy} onClick={()=>edit(note)}>Editar</Button><Button variant="ghost" size="sm" disabled={busy} onClick={()=>onChat(note)}>Consultar en chat</Button><Button variant="ghost" size="sm" disabled={busy} onClick={()=>void run(async()=>{await request('/notes/'+note.id,{archived:!note.archived,version:note.version},'PATCH');await refresh();})}>{note.archived?'Restaurar':'Archivar'}</Button></div>
  </Surface>)}</div>
 </section>;
}
