import {InputControl, TextareaControl} from './form-controls.tsx';
import {LoadingState} from './loading.tsx';
import { useEffect, useState } from 'react';
import { FileText, Pencil, Download } from 'lucide-react';
import type { ChatMemoryDocument } from '../server/chat-memory.ts';
import { request } from './api.ts';
import { Button, Surface } from './ui.tsx';
import { PageToolbar } from './page-toolbar.tsx';
import { Table } from './data-table.tsx';
export function ChatMemories({revision}:{revision:number}) {
 const [rows,setRows]=useState<ChatMemoryDocument[]>([]),[selected,setSelected]=useState<ChatMemoryDocument|null>(null),[summary,setSummary]=useState(''),[query,setQuery]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [ready,setReady]=useState(false);
 const refresh=()=>request<ChatMemoryDocument[]>('/chat-memory').then(data=>{setRows(data);setReady(true);});
 useEffect(()=>{void refresh().catch(e=>setError(e.message));},[revision]);
 return <section aria-label="Memorias del chat" className="chat-memory-workspace"><h2>Memorias del chat</h2><PageToolbar label="Memorias del chat" filters={<label>Buscar en conversaciones<InputControl type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tema, preferencia o proyecto"/></label>}/>
 {error&&<p role="alert" className="error">{error}</p>}
 {!ready&&!error?<LoadingState label="Cargando memorias…"/>:<Table label="Memorias compactadas" rowKey={r=>r.id} data={rows.filter(r=>`${r.summary} ${r.sources.map(s=>s.text).join(' ')}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es')))} emptyMessage="Tus mensajes se reunirán aquí automáticamente." columns={[
  {key:'file',header:'Documento',render:r=><span className="financial-identity"><FileText aria-hidden="true"/><span><strong>{r.filename}</strong><small>{r.sources.length} {r.sources.length===1?'mensaje':'mensajes'} · {r.compactedIds?'Resumen interno':r.edited?'Corregido por ti':'Compactado'}</small></span></span>},
  {key:'summary',header:'Resumen',render:r=><span className="memory-excerpt">{r.summary}</span>},
  {key:'date',header:'Actualización',render:r=>new Date(r.updatedAt).toLocaleDateString('es-CO')},
  {key:'actions',header:'Acciones',render:r=><div className="subscription-actions"><Button size="sm" variant="ghost" iconOnly aria-label={`Abrir ${r.filename}`} title="Abrir memoria" icon={<Pencil/>} onClick={()=>{setSelected(r);setSummary(r.summary);}}/><a className="memory-download" href={`/api/chat-memory/${r.id}/file`} download aria-label={`Descargar ${r.filename}`}><Download size={16}/></a></div>},
 ]}/>}
 {selected&&<Surface><form aria-label="Editar resumen" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await request('/chat-memory/'+selected.id,{summary,version:selected.version},'PATCH');await refresh();setSelected(null);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>
 <h3>{selected.filename}</h3><label>Resumen<TextareaControl rows={6} maxLength={4000} required value={summary} onChange={e=>setSummary(e.target.value)} disabled={busy}/></label><div className="subscription-actions"><Button type="submit" disabled={busy}>Guardar corrección</Button><Button variant="ghost" disabled={busy} onClick={()=>setSelected(null)}>Cerrar</Button></div>
 <details><summary>Mensajes de origen · {selected.sources.length}</summary>{selected.sources.map(s=><blockquote key={s.id}><small>{new Date(s.createdAt).toLocaleString('es-CO')}</small><p>{s.text}</p></blockquote>)}</details>
 </form></Surface>}
 </section>;
}
export function BotPersonality() {
 const [value,setValue]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{void request<{instructions:string}>('/bot/personality').then(r=>{setValue(r.instructions);setReady(true);}).catch(e=>setError(e.message));},[]);
 if(!ready&&!error)return <LoadingState variant="form" label="Cargando personalidad…"/>;
 return <Surface className="bot-personality"><form aria-label="Personalidad del bot" onSubmit={async e=>{e.preventDefault();setBusy(true);setNotice('');setError('');try{await request('/bot/personality',{instructions:value});setNotice('Personalidad guardada.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}><h2>Personalidad del bot</h2><label>Estilo e instrucciones<TextareaControl rows={5} maxLength={6000} required disabled={!ready||busy} value={value} onChange={e=>setValue(e.target.value)}/></label><Button type="submit" disabled={!ready||busy}>Guardar personalidad</Button>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}</form></Surface>;
}
