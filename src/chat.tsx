import { Badge, Button } from './ui.tsx';
import type { AgentFocus } from '../shared/agent-focus.ts';
import type { FormEvent } from 'react';
import { useId, useRef, useEffect } from 'react';
import type { ChatEntry } from '../server/store.ts';
import { AgentActionCard } from './agent-action.tsx';

// Presentation compatibility for the two retired system notices; stored history is unchanged.
function displayReply(reply: string) {
  return reply.replace(/^Chat local sin IA conversacional\. /, '')
    .replace(/^Modo local sin IA: no interpreto lenguaje natural ni registro datos desde el chat\. /, '');
}

export function Chat({ entries, draft, onDraft, onSend, busy, onDecide, onConfigure, referenceLabels, error, agentReady, focus='todo' }: {
  entries: ChatEntry[]; draft: string; onDraft: (value: string) => void;
  onSend: (event: FormEvent) => void; busy: boolean;
  onDecide?:(id:string,confirm:boolean)=>void;onConfigure?:()=>void;referenceLabels?:Record<string,string>;error?:string;agentReady?:boolean;focus?:AgentFocus;
}) {
  const commandId = useId();
  const conversation=useRef<HTMLDivElement>(null);
  useEffect(()=>{const element=conversation.current;if(element)element.scrollTop=element.scrollHeight;},[entries.length]);
  return <section className="panel chat" aria-label="Chat de CodosBrain">
    <h2>Conversemos con tus datos</h2>
    <p className="muted">Consulta, analiza y gestiona tu información desde aquí.</p>
    <Badge>Enfoque: {focus==='todo'?'general':focus}</Badge>
    {agentReady===false&&<div className="agent-setup"><span>Configura y activa tu agente para conversar.</span><Button size="sm" variant="secondary" onClick={onConfigure}>Configurar agente</Button></div>}
    <div className="conversation" aria-label="Conversación guardada" ref={conversation}>
      {entries.map(entry => <article className="exchange" key={entry.id}>
        <div className="message user"><strong>Tú</strong><p>{entry.text}</p></div>
        <div className="message"><strong>CodosBrain</strong><p>{displayReply(entry.reply)}</p>
          <small>{new Date(entry.createdAt).toLocaleString('es-CO')}</small></div>
        {entry.agent?.sources.length ? <details className="agent-sources"><summary>Fuentes consultadas · {entry.agent.sources.length}</summary><ul>{entry.agent.sources.map(source=><li key={source.ref}>{source.title}<small>{source.ref}</small></li>)}</ul></details>:null}
        {entry.agent?.actions.map(action=><AgentActionCard key={action.id} action={action} busy={busy} onDecide={onDecide} referenceLabels={referenceLabels}/>)}
        {entry.agent?.status==='failed'&&<Button size="sm" variant="ghost" disabled={busy} onClick={()=>onDraft(entry.text)}>Volver a preparar consulta</Button>}
      </article>)}
    </div>
    <div className="quick-actions">{['¿Qué tengo pendiente?', '/finanzas', '/agenda', '/memoria', '/todo', '/ayuda'].map(command =>
      <Button size="sm" className="secondary" key={command} disabled={busy} onClick={() => onDraft(command)}>{command}</Button>)}
    </div>
    <div className="chat-operation-status" role="status">{busy?'Procesando tu solicitud…':''}</div>
    {error&&<p role="alert" className="error">{error}</p>}
    <form onSubmit={onSend} className="composer">
      <label htmlFor={commandId}>Escribe a CodosBrain</label>
      <div><input id={commandId} value={draft} onChange={event => onDraft(event.target.value)}
        maxLength={4000} required disabled={busy} autoComplete="off" />
        <Button busy={busy} disabled={!draft.trim()}>Enviar</Button></div>
    </form>
  </section>;
}
