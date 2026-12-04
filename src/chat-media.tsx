import {InputControl} from './form-controls.tsx';
import {useState} from 'react';
import {FileText,ArrowLeft} from 'lucide-react';
import type {ChatEntry} from '../server/store.ts';
import {Button} from './ui.tsx';
import {Table} from './data-table.tsx';

export function ChatMedia({entries,onClose}:{entries:ChatEntry[];onClose:()=>void}){
 const [query,setQuery]=useState('');
 const files=[...new Map(entries.flatMap(entry=>(entry.attachments??[]).map(file=>[file.id,{...file,date:entry.createdAt}] as const))).values()].reverse();
 return <section className="chat-media" aria-label="Media del chat">
  <header className="ui-section-header"><h2>Media</h2><Button variant="ghost" icon={<ArrowLeft/>} onClick={onClose}>Volver al chat</Button></header>
  <InputControl type="search" aria-label="Buscar archivos compartidos" placeholder="Buscar archivos…" value={query} onChange={e=>setQuery(e.target.value)}/>
  <Table label="Archivos compartidos con el chatbot" data={files.filter(file=>file.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))} rowKey={file=>file.id} emptyMessage={files.length?'No hay archivos que coincidan.':'Todavía no has compartido archivos.'} columns={[
   {key:'file',header:'Archivo',render:file=><div className="chat-media-file">{file.mimeType.startsWith('image/')?<img loading="lazy" src={'/api/documents/'+encodeURIComponent(file.id)+'/file'} alt={'Vista previa de '+file.name}/>:<FileText aria-hidden="true"/>}<span>{file.name}<small>{file.mimeType} · {Math.ceil(file.size/1024)} KB</small></span></div>},
   {key:'date',header:'Compartido',render:file=>new Date(file.date).toLocaleString('es-CO',{timeZone:'America/Bogota'})},
   {key:'actions',header:'Acciones',render:file=><a href={'/api/documents/'+encodeURIComponent(file.id)+'/file'} download>Descargar</a>},
  ]}/>
 </section>;
}
