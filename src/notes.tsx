import {InputControl} from './form-controls.tsx';
import {useEffect,useRef,useState,useLayoutEffect,type ReactNode} from 'react';
import {Plus,Paperclip,StickyNote,Eye,Pencil,MessageSquare,Archive,ArchiveRestore,Share2,ArrowLeft} from 'lucide-react';
import type {NoteView} from '../server/notes.ts';
import type {DocumentRecord} from '../server/documents.ts';
import {attachmentAccept} from '../shared/file-formats.ts';
import {request,pendingKey} from './api.ts';
import {readChatFile} from './documents.tsx';
import {Button,Surface,EmptyState,Badge} from './ui.tsx';
import {PageToolbar} from './page-toolbar.tsx';

import {defaultFormat, type NoteFormat} from '../shared/note-format.ts';
import {NoteEditor} from './note-editor.tsx';
import {NoteContent,NoteKindIcon,noteKind} from './note-content.tsx';
import {ShareLink} from './share-link.tsx';

function NotesGrid({children}:{children:ReactNode}){
 const grid=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const container=grid.current;
  if(!container || typeof ResizeObserver==='undefined')return;
  const gap=()=>parseFloat(getComputedStyle(container).columnGap)||0;
  const size=(card:HTMLElement,spacing:number)=>{
   card.style.gridRowEnd='span '+Math.ceil(card.getBoundingClientRect().height+spacing);
  };
  const spacing=gap();
  const observer=new ResizeObserver(entries=>{
   const currentGap=gap();
   for(const {target} of entries)size(target as HTMLElement,currentGap);
  });
  container.dataset.packed='true';
  for(const card of Array.from(container.children)){
   size(card as HTMLElement,spacing);observer.observe(card);
  }
  return ()=>observer.disconnect();
 },[children]);
 return <div ref={grid} className="notes-grid">{children}</div>;
}

export function Notes({page,revision,onChat}:{page:string;revision:number;onChat:(note:NoteView)=>void}){
 const [rows,setRows]=useState<NoteView[]>([]),[query,setQuery]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [editing,setEditing]=useState<NoteView|null|undefined>(),[title,setTitle]=useState(''),[text,setText]=useState(''),[files,setFiles]=useState<DocumentRecord[]>([]);
 const [format,setFormat]=useState<NoteFormat>(defaultFormat),[viewId,setViewId]=useState(''),[shareId,setShareId]=useState('');
 useEffect(()=>{setViewId('');setShareId('');},[page]);
 const viewing=rows.find(row=>row.id===viewId),sharing=rows.find(row=>row.id===shareId);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{let active=true,inFlight=false;async function load(){if(inFlight)return;inFlight=true;try{const notes=await request<NoteView[]>('/notes');if(active)setRows(notes);}catch(e){if(active)setError((e as Error).message);}finally{inFlight=false;}}
  void load();const timer=setInterval(()=>{if(document.visibilityState!=='hidden')void load();},10000);window.addEventListener('focus',load);return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',load);};
 },[revision]);
 const refresh=async()=>setRows(await request<NoteView[]>('/notes'));
 async function run(work:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await work();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 function edit(note:NoteView|null){setFormat(note?.format??defaultFormat);setEditing(note);setTitle(note?.title??'');setText(note?.text??'');setFiles(note?.files??[]);setError('');setNotice('');}
 async function save(){const body={title,text,format,fileIds:files.map(f=>f.id)};
  if(editing)await request('/notes/'+editing.id,{...body,version:editing.version},'PATCH');
  else{const pending=pendingKey('/notes',body);await request('/notes',{...body,idempotencyKey:pending.key});pending.complete();}
  setEditing(undefined);await refresh();setNotice('Nota guardada.');
 }
 async function upload(selected:File[]){if(files.length+selected.length>3)throw Error('Puedes adjuntar hasta tres archivos por nota.');if(selected.reduce((n,f)=>n+f.size,files.reduce((n,f)=>n+f.size,0))>12*1024*1024)throw Error('Los adjuntos pueden sumar hasta 12 MB.');
  for(const file of selected){const saved=await request<DocumentRecord>('/chat/attachments',await readChatFile(file));setFiles(previous=>[...previous,saved]);}
 }
 const filtered=rows.filter(note=>note.archived===(page==='Archivadas')&&(page==='Imágenes'?note.files.some(f=>f.mimeType.startsWith('image/')):page==='Audio'?note.files.some(f=>f.mimeType.startsWith('audio/')):page==='Texto'?Boolean(note.text):true)&&`${note.title} ${note.text} ${note.files.map(f=>f.name).join(' ')}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es')));
 return <section className="notes-workspace" aria-label="Biblioteca de notas">
  {sharing&&<ShareLink key={sharing.id} title={sharing.title} endpoint={'/notes/'+sharing.id+'/share'} onClose={()=>setShareId('')}/>}
  {viewing && editing===undefined ? <PageToolbar label="Nota">
    <Button variant="ghost" icon={<ArrowLeft/>} onClick={()=>setViewId('')}>Volver a notas</Button>
    <Button variant="secondary" icon={<Pencil/>} onClick={()=>edit(viewing)}>Editar</Button>
    {!viewing.archived&&<Button variant="secondary" icon={<Share2/>} onClick={()=>setShareId(viewing.id)}>Compartir</Button>}
  </PageToolbar> : editing!==undefined ? <PageToolbar label="Edición de nota"><Button variant="ghost" icon={<ArrowLeft/>} disabled={busy} onClick={()=>setEditing(undefined)}>Volver</Button></PageToolbar> :
  <PageToolbar label="Notas" filters={<InputControl type="search" aria-label="Buscar notas" placeholder="Buscar notas…" value={query} onChange={e=>setQuery(e.target.value)}/> }><Button icon={<Plus size={16}/>} disabled={busy} onClick={()=>edit(null)}>Nueva nota</Button></PageToolbar>}
  {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="notice">{notice}</p>}
  {editing!==undefined&&<Surface className="note-editor"><form onSubmit={e=>{e.preventDefault();void run(save);}}>
   <h2>{editing?'Editar nota':'Nueva nota'}</h2>
   <label>Título<InputControl value={title} onChange={e=>setTitle(e.target.value)} maxLength={180} required disabled={busy}/></label>
   <NoteEditor key={editing?.id??'new'} text={text} format={format} disabled={busy} onChange={(value,next)=>{setText(value);setFormat(next);}}/>
   {text.length>12000&&<p role="alert">El texto supera los 12.000 caracteres.</p>}
   <InputControl ref={input} type="file" hidden multiple accept={attachmentAccept} aria-label="Archivos de la nota" disabled={busy} onChange={e=>{const selected=Array.from(e.target.files??[]);e.target.value='';if(selected.length)void run(()=>upload(selected));}}/>
   {files.length>0&&<ul className="chat-attachments">{files.map(file=><li key={file.id}><span>{file.name}</span><Button type="button" variant="ghost" size="sm" aria-label={'Quitar '+file.name} disabled={busy} onClick={()=>setFiles(previous=>previous.filter(f=>f.id!==file.id))}>×</Button></li>)}</ul>}
   <small className="muted">Texto, imágenes, audio o documentos. Hasta 3 archivos, 6 MB cada uno y 12 MB en total.</small>
   <div className="note-actions"><Button type="button" variant="secondary" icon={<Paperclip size={16}/>} disabled={busy||files.length>=3} onClick={()=>input.current?.click()}>Adjuntar</Button><Button type="submit" busy={busy} disabled={!title.trim()||text.length>12000||!text.trim()&&!files.length}>Guardar nota</Button><Button type="button" variant="ghost" disabled={busy} onClick={()=>setEditing(undefined)}>Cancelar</Button></div>
  </form></Surface>}
  {editing===undefined && (viewing ? <Surface as="article" className="note-reader" data-kind={noteKind(viewing)}>
    <div className="note-heading"><NoteKindIcon note={viewing}/><h2>{viewing.title}</h2></div><NoteContent note={viewing} detail/>
  </Surface> : <>
  {!filtered.length&&<EmptyState icon={<StickyNote/>} title={query?'No hay notas que coincidan':'Todavía no hay notas aquí'}>Crea una nota, usa /nota o adjunta un archivo al chat o Telegram y pide guardarlo aquí.</EmptyState>}
  <NotesGrid>{filtered.map(note=><Surface as="article" className="note-card" key={note.id} data-kind={noteKind(note)}>
   <div className="note-heading"><NoteKindIcon note={note}/><h2>{note.title}</h2><Badge>{note.source.startsWith('Telegram')?'Telegram':note.source.startsWith('Chat')?'Chat':'Web'}</Badge></div>
   <NoteContent note={note}/>
   <small className="muted">{new Date(note.createdAt).toLocaleString('es-CO')}</small>
   <div className="note-actions"><Button variant="ghost" size="sm" icon={<Eye/>} onClick={()=>setViewId(note.id)}>Ver</Button><Button variant="ghost" size="sm" icon={<Pencil/>} disabled={busy} onClick={()=>edit(note)}>Editar</Button><Button variant="ghost" size="sm" icon={<MessageSquare/>} disabled={busy} onClick={()=>onChat(note)}>Consultar en chat</Button>{!note.archived&&<Button variant="ghost" size="sm" icon={<Share2/>} onClick={()=>setShareId(note.id)}>Compartir</Button>}<Button icon={note.archived?<ArchiveRestore/>:<Archive/>} variant="ghost" size="sm" disabled={busy} onClick={()=>void run(async()=>{await request('/notes/'+note.id,{archived:!note.archived,version:note.version},'PATCH');await refresh();})}>{note.archived?'Restaurar':'Archivar'}</Button></div>
  </Surface>)}</NotesGrid></>)}
 </section>;
}
