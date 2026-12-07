import {ChatOptions,type ChatOptionsActions} from './chat-options.tsx';
import {InputControl, TextareaControl} from './form-controls.tsx';
import { Badge, Button } from './ui.tsx';
import {useChatTransfer} from './chat-transfer.ts';
import { agentFocuses,type AgentFocus } from '../shared/agent-focus.ts';
import type { FormEvent } from 'react';
import { useId, useRef, useEffect, useState } from 'react';
import { Paperclip,ArrowUp,Brain } from 'lucide-react';
import type { ChatMemoryDocument } from '../server/chat-memory.ts';
import type { ChatEntry } from '../server/store.ts';
import { AgentActionCard } from './agent-action.tsx';
import {attachmentAccept} from '../shared/file-formats.ts';
import {maxAttachments} from '../shared/attachment-limits.ts';

// Presentation compatibility for the two retired system notices; stored history is unchanged.
function displayReply(reply: string) {
  return reply.replace(/^Chat local sin IA conversacional\. /, '')
    .replace(/^Modo local sin IA: no interpreto lenguaje natural ni registro datos desde el chat\. /, '');
}
export type OutgoingMessage={text:string;attachments:{id:string;name:string}[];status:'sending'|'failed';error?:string};

export function Chat({ onClearFocus,entries, draft, onDraft, onSend, busy, onDecide, onConfigure, referenceLabels, error, agentReady, focus='todo',attachments=[],onFiles,onRemoveFile,onCompact,compactMemory,mobile=false,hideComposer=false,outgoing,onRetry,onMedia }: {
  entries: ChatEntry[]; draft: string; onDraft: (value: string) => void;
  onSend: (event: FormEvent) => void; busy: boolean; mobile?:boolean; hideComposer?:boolean;
  onDecide?:(id:string,confirm:boolean)=>void;onConfigure?:()=>void;referenceLabels?:Record<string,string>;error?:string;agentReady?:boolean;focus?:AgentFocus;
  attachments?:{id:string;name:string}[];onFiles?:(files:File[])=>void;onRemoveFile?:(id:string)=>void;onCompact?:()=>void;compactMemory?:ChatMemoryDocument|null;
  outgoing?:OutgoingMessage|null;onRetry?:()=>void;onMedia?:()=>void;onClearFocus?:()=>void;
}) {
  const commands=useRef<HTMLDetailsElement>(null);
  const transfer=useChatTransfer(onFiles,busy);
  const [showHistory,setShowHistory]=useState(false);
  useEffect(()=>setShowHistory(false),[compactMemory?.version]);
  const compacted=new Set(compactMemory?.compactedIds??[]);
  const visibleEntries=showHistory?entries:entries.filter(e=>!compacted.has(e.id)||e.agent?.actions.some(a=>a.status==='pending'));
  const labels={...Object.fromEntries(entries.flatMap(entry=>(entry.agent?.actions??[]).filter(action=>action.title).map(action=>['$action:'+action.id,action.title!]))),...referenceLabels};
  const conversation=useRef<HTMLDivElement>(null);
  useEffect(()=>{const element=conversation.current;if(element)element.scrollTop=element.scrollHeight;},[entries.length,outgoing?.status]);
  return <section className="panel chat" aria-label="Chat de CodosBrain" {...transfer.handlers} data-dragging={transfer.dragging||undefined}>
    {transfer.dragging&&<p className="chat-drop-hint" role="status">Suelta los archivos para adjuntarlos</p>}
    {!mobile&&<Badge>Enfoque: {focus==='todo'?'general':focus}</Badge>}{!mobile&&focus!=='todo'&&onClearFocus&&<Button size="sm" variant="ghost" disabled={busy} onClick={onClearFocus}>Quitar enfoque</Button>}
    {agentReady===false&&<div className="agent-setup"><span>Configura y activa tu agente para conversar.</span><Button size="sm" variant="secondary" onClick={onConfigure}>Configurar agente</Button></div>}
    <div className="conversation" aria-label="Conversación guardada" ref={conversation}>
      {mobile&&!entries.length&&<div className="mobile-chat-welcome"><Brain aria-hidden="true"/><h1>¿Qué hacemos hoy?</h1><p>Una idea, una pregunta o algo que quieras organizar.</p><div>{['¿Qué tengo pendiente?','Revisemos mi presupuesto'].map(text=><Button key={text} variant="secondary" disabled={busy} onClick={()=>onDraft(text)}>{text}</Button>)}</div></div>}
      {compactMemory&&<details className="chat-context"><summary>Memoria interna · {compacted.size} {compacted.size===1?'mensaje':'mensajes'}</summary><p>{compactMemory.summary}</p><Button type="button" variant="ghost" size="sm" onClick={()=>setShowHistory(v=>!v)}>{showHistory?'Ocultar historial':'Ver historial anterior'}</Button></details>}
      {visibleEntries.map(entry => <article className="exchange" key={entry.id}>
        <div className="message user"><strong>Tú</strong><p>{entry.text}</p>{entry.attachments?.map(file=><a className="chat-file-link" key={file.id} href={'/api/documents/'+file.id+'/file'} download>{file.name}</a>)}</div>
        <div className="message"><strong>CodosBrain</strong><p>{displayReply(entry.reply)}</p>
          <small>{new Date(entry.createdAt).toLocaleString('es-CO')}</small></div>
        {entry.agent?.sources.length ? <details className="agent-sources"><summary>Fuentes consultadas · {entry.agent.sources.length}</summary><ul>{entry.agent.sources.map(source=><li key={source.ref}>{source.title}<small>{source.ref}</small></li>)}</ul></details>:null}
        {entry.agent?.actions.map(action=><AgentActionCard key={action.id} action={action} busy={busy} onDecide={onDecide} referenceLabels={labels}/>)}
        {entry.agent?.status==='failed'&&<Button size="sm" variant="ghost" disabled={busy} onClick={()=>onDraft(entry.text)}>Volver a preparar consulta</Button>}
      </article>)}
      {outgoing&&<article className="exchange" aria-label="Mensaje pendiente"><div className="message user"><strong>Tú</strong><p>{outgoing.text}</p>{outgoing.attachments.map(file=><a className="chat-file-link" key={file.id} href={'/api/documents/'+file.id+'/file'} download>{file.name}</a>)}<small>{outgoing.status==='sending'?'Enviando…':'Envío sin confirmar'}</small></div>
       {outgoing.status==='sending'?<div className="message chat-thinking" role="status" aria-label="CodosBrain está pensando"><strong>CodosBrain</strong><span className="thinking-dots" aria-hidden="true"><i/><i/><i/></span><span>Pensando…</span></div>:<div className="chat-send-error"><p role="alert">{outgoing.error??'No se pudo confirmar el envío.'}</p><Button variant="secondary" size="sm" disabled={busy} onClick={onRetry}>Reintentar mensaje</Button></div>}
      </article>}
    </div>
    {!mobile&&<div className="chat-controls"><div className="chat-command-context"><details className="chat-commands" ref={commands}><summary>Comandos</summary><div>{['¿Qué tengo pendiente?',...agentFocuses.map(value=>'/'+value),'/nota','/ayuda'].map(command =>
      <Button type="button" size="sm" variant="ghost" key={command} disabled={busy} onClick={() => {onDraft(command);if(commands.current)commands.current.open=false;}}>{command}</Button>)}</div></details>{mobile&&<span className="chat-focus" aria-label="Enfoque actual">{focus==='todo'?'general':focus}</span>}</div>
      {mobile&&onMedia&&<Button type="button" variant="ghost" size="sm" onClick={onMedia}>Media</Button>}<Button type="button" variant="ghost" size="sm" disabled={busy||!onCompact||agentReady===false} onClick={onCompact}>Compactar chat</Button>
    </div>}
    <div className="chat-operation-status" role="status">{busy&&!outgoing?'Procesando tu solicitud…':''}</div>
    {error&&<p role="alert" className="error">{error}</p>}
    {!hideComposer&&<ChatComposer options={{focus,onMedia,onCompact,onClearFocus,agentReady}} draft={draft} onDraft={onDraft} onSend={onSend} busy={busy} mobile={mobile} attachments={attachments} onFiles={onFiles} onRemoveFile={onRemoveFile}/>}

  </section>;
}

export function ChatComposer({options,draft,onDraft,onSend,busy,mobile=false,attachments=[],onFiles,onRemoveFile}:{
 options?:ChatOptionsActions;draft:string;onDraft:(value:string)=>void;onSend:(event:FormEvent)=>void;busy:boolean;mobile?:boolean;
 attachments?:{id:string;name:string}[];onFiles?:(files:File[])=>void;onRemoveFile?:(id:string)=>void;
}){
 const commandId=useId(),attachmentHelpId=useId(),files=useRef<HTMLInputElement>(null),messageInput=useRef<HTMLTextAreaElement>(null);
 const transfer=useChatTransfer(onFiles,busy);
 useEffect(()=>{const input=messageInput.current;if(input){input.style.height='auto';input.style.height=Math.min(input.scrollHeight,144)+'px';}},[draft,mobile]);
 return (    <form onSubmit={onSend} className="composer" {...transfer.handlers} data-dragging={transfer.dragging||undefined}>
      {transfer.dragging&&<p className="chat-drop-hint" role="status">Suelta los archivos para adjuntarlos</p>}
      {attachments.length>0&&<ul className="chat-attachments">{attachments.map(file=><li key={file.id}><span>{file.name}</span><Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={'Quitar '+file.name} onClick={()=>onRemoveFile?.(file.id)}>×</Button></li>)}</ul>}
      {(!mobile||attachments.length>0)&&<small id={attachmentHelpId} aria-live="polite">{attachments.length} de {maxAttachments} archivos · 6 MB por archivo · 12 MB en total</small>}
      <InputControl ref={files} type="file" multiple hidden aria-label="Adjuntar fotos o documentos" aria-describedby={!mobile||attachments.length>0?attachmentHelpId:undefined} accept={attachmentAccept} disabled={busy} onChange={e=>{if(e.target.files?.length)onFiles?.(Array.from(e.target.files));e.target.value='';}}/>
      <div>{mobile?<ChatOptions {...options} busy={busy} attachments={attachments.length} onDraft={onDraft} onAttach={onFiles?()=>files.current?.click():undefined}/>:<Button type="button" variant="ghost" icon={<Paperclip size={18}/>} iconOnly aria-label="Adjuntar archivo" title="Adjuntar imagen, audio o documento" disabled={busy||!onFiles} onClick={()=>files.current?.click()}/>} {mobile?<TextareaControl ref={messageInput} id={commandId} aria-label="Escribe a CodosBrain" placeholder="Escribe o adjunta algo…" rows={1} value={draft} onChange={event=>onDraft(event.target.value)} maxLength={4000} required={!attachments.length} disabled={busy}/>:<InputControl id={commandId} aria-label="Escribe a CodosBrain" value={draft} onChange={event => onDraft(event.target.value)}
        maxLength={4000} required={!attachments.length} disabled={busy} autoComplete="off" />}
        <Button type="submit" busy={busy} iconOnly={mobile} aria-label={mobile?'Enviar':undefined} disabled={!draft.trim()&&!attachments.length}>{mobile?<ArrowUp aria-hidden="true"/>:'Enviar'}</Button></div>
    </form>);
}
