import { Badge, Button } from './ui.tsx';
import type { AgentFocus } from '../shared/agent-focus.ts';
import type { FormEvent } from 'react';
import { useId, useRef, useEffect, useState } from 'react';
import { Paperclip } from 'lucide-react';
import type { ChatMemoryDocument } from '../server/chat-memory.ts';
import type { ChatEntry } from '../server/store.ts';
import { AgentActionCard } from './agent-action.tsx';
import {attachmentAccept} from '../shared/file-formats.ts';

// Presentation compatibility for the two retired system notices; stored history is unchanged.
function displayReply(reply: string) {
  return reply.replace(/^Chat local sin IA conversacional\. /, '')
    .replace(/^Modo local sin IA: no interpreto lenguaje natural ni registro datos desde el chat\. /, '');
}

export function Chat({ entries, draft, onDraft, onSend, busy, onDecide, onConfigure, referenceLabels, error, agentReady, focus='todo',attachments=[],onFiles,onRemoveFile,onCompact,compactMemory }: {
  entries: ChatEntry[]; draft: string; onDraft: (value: string) => void;
  onSend: (event: FormEvent) => void; busy: boolean;
  onDecide?:(id:string,confirm:boolean)=>void;onConfigure?:()=>void;referenceLabels?:Record<string,string>;error?:string;agentReady?:boolean;focus?:AgentFocus;
  attachments?:{id:string;name:string}[];onFiles?:(files:File[])=>void;onRemoveFile?:(id:string)=>void;onCompact?:()=>void;compactMemory?:ChatMemoryDocument|null;
}) {
  const commandId = useId();
  const files=useRef<HTMLInputElement>(null),commands=useRef<HTMLDetailsElement>(null);
  const [showHistory,setShowHistory]=useState(false);
  useEffect(()=>setShowHistory(false),[compactMemory?.version]);
  const compacted=new Set(compactMemory?.compactedIds??[]);
  const visibleEntries=showHistory?entries:entries.filter(e=>!compacted.has(e.id)||e.agent?.actions.some(a=>a.status==='pending'));
  const labels={...Object.fromEntries(entries.flatMap(entry=>(entry.agent?.actions??[]).filter(action=>action.title).map(action=>['$action:'+action.id,action.title!]))),...referenceLabels};
  const conversation=useRef<HTMLDivElement>(null);
  useEffect(()=>{const element=conversation.current;if(element)element.scrollTop=element.scrollHeight;},[entries.length]);
  return <section className="panel chat" aria-label="Chat de CodosBrain">
    <Badge>Enfoque: {focus==='todo'?'general':focus}</Badge>
    {agentReady===false&&<div className="agent-setup"><span>Configura y activa tu agente para conversar.</span><Button size="sm" variant="secondary" onClick={onConfigure}>Configurar agente</Button></div>}
    <div className="conversation" aria-label="Conversación guardada" ref={conversation}>
      {compactMemory&&<details className="chat-context"><summary>Memoria interna · {compacted.size} {compacted.size===1?'mensaje':'mensajes'}</summary><p>{compactMemory.summary}</p><Button type="button" variant="ghost" size="sm" onClick={()=>setShowHistory(v=>!v)}>{showHistory?'Ocultar historial':'Ver historial anterior'}</Button></details>}
      {visibleEntries.map(entry => <article className="exchange" key={entry.id}>
        <div className="message user"><strong>Tú</strong><p>{entry.text}</p>{entry.attachments?.map(file=><a className="chat-file-link" key={file.id} href={'/api/documents/'+file.id+'/file'} download>{file.name}</a>)}</div>
        <div className="message"><strong>CodosBrain</strong><p>{displayReply(entry.reply)}</p>
          <small>{new Date(entry.createdAt).toLocaleString('es-CO')}</small></div>
        {entry.agent?.sources.length ? <details className="agent-sources"><summary>Fuentes consultadas · {entry.agent.sources.length}</summary><ul>{entry.agent.sources.map(source=><li key={source.ref}>{source.title}<small>{source.ref}</small></li>)}</ul></details>:null}
        {entry.agent?.actions.map(action=><AgentActionCard key={action.id} action={action} busy={busy} onDecide={onDecide} referenceLabels={labels}/>)}
        {entry.agent?.status==='failed'&&<Button size="sm" variant="ghost" disabled={busy} onClick={()=>onDraft(entry.text)}>Volver a preparar consulta</Button>}
      </article>)}
    </div>
    <div className="chat-controls"><details className="chat-commands" ref={commands}><summary>Comandos</summary><div>{['¿Qué tengo pendiente?', '/finanzas', '/agenda', '/memoria', '/notas', '/nota', '/documentos', '/todo', '/ayuda'].map(command =>
      <Button type="button" size="sm" variant="ghost" key={command} disabled={busy} onClick={() => {onDraft(command);if(commands.current)commands.current.open=false;}}>{command}</Button>)}</div></details>
      <Button type="button" variant="ghost" size="sm" disabled={busy||!onCompact||agentReady===false} onClick={onCompact}>Compactar chat</Button>
    </div>
    <div className="chat-operation-status" role="status">{busy?'Procesando tu solicitud…':''}</div>
    {error&&<p role="alert" className="error">{error}</p>}
    <form onSubmit={onSend} className="composer">
      {attachments.length>0&&<ul className="chat-attachments">{attachments.map(file=><li key={file.id}><span>{file.name}</span><Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={'Quitar '+file.name} onClick={()=>onRemoveFile?.(file.id)}>×</Button></li>)}</ul>}
      <input ref={files} type="file" multiple hidden aria-label="Adjuntar fotos o documentos" accept={attachmentAccept} disabled={busy} onChange={e=>{if(e.target.files?.length)onFiles?.(Array.from(e.target.files));e.target.value='';}}/>
      <div><Button type="button" variant="ghost" icon={<Paperclip size={18}/>} iconOnly aria-label="Adjuntar archivo" title="Adjuntar imagen, audio o documento" disabled={busy||!onFiles} onClick={()=>files.current?.click()}/><input id={commandId} aria-label="Escribe a CodosBrain" value={draft} onChange={event => onDraft(event.target.value)}
        maxLength={4000} required={!attachments.length} disabled={busy} autoComplete="off" />
        <Button type="submit" busy={busy} disabled={!draft.trim()&&!attachments.length}>Enviar</Button></div>
    </form>
  </section>;
}
