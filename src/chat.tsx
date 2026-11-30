import { Button } from './ui.tsx';
import type { FormEvent } from 'react';
import { useId } from 'react';
import type { ChatEntry } from '../server/store.ts';

// Presentation compatibility for the two retired system notices; stored history is unchanged.
function displayReply(reply: string) {
  return reply.replace(/^Chat local sin IA conversacional\. /, '')
    .replace(/^Modo local sin IA: no interpreto lenguaje natural ni registro datos desde el chat\. /, '');
}

export function Chat({ entries, draft, onDraft, onSend, busy }: {
  entries: ChatEntry[]; draft: string; onDraft: (value: string) => void;
  onSend: (event: FormEvent) => void; busy: boolean;
}) {
  const commandId = useId();
  return <section className="panel chat" aria-label="Chat local">
    <h2>Conversemos con tus datos</h2>
    <p className="muted">Consulta tus datos con los comandos y accesos rápidos.</p>
    <div className="conversation" aria-label="Conversación guardada">
      {entries.map(entry => <article className="exchange" key={entry.id}>
        <div className="message user"><strong>Tú</strong><p>{entry.text}</p></div>
        <div className="message"><strong>CodosBrain</strong><p>{displayReply(entry.reply)}</p>
          <small>{new Date(entry.createdAt).toLocaleString('es-CO')}</small></div>
      </article>)}
    </div>
    <div className="quick-actions">{['/ayuda', '/gastos', '/memoria', '/correo'].map(command =>
      <Button size="sm" className="secondary" key={command} disabled={busy} onClick={() => onDraft(command)}>{command}</Button>)}
    </div>
    <form onSubmit={onSend} className="composer">
      <label htmlFor={commandId}>Mensaje o comando local</label>
      <div><input id={commandId} value={draft} onChange={event => onDraft(event.target.value)}
        maxLength={4000} required disabled={busy} autoComplete="off" />
        <Button disabled={busy || !draft.trim()}>Enviar</Button></div>
    </form>
  </section>;
}
