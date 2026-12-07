import {useEffect,useId,useRef,useState} from 'react';
import {Ellipsis,Paperclip,Images,Brain,Terminal,X,ChevronDown} from 'lucide-react';
import {Button} from './ui.tsx';
import {agentFocuses,type AgentFocus} from '../shared/agent-focus.ts';
import {maxAttachments} from '../shared/attachment-limits.ts';

export type ChatOptionsActions={focus?:AgentFocus;onMedia?:()=>void;onCompact?:()=>void;onClearFocus?:()=>void;agentReady?:boolean};
export function ChatOptions({busy,onAttach,onDraft,attachments,...actions}:ChatOptionsActions&{busy:boolean;onAttach?:()=>void;onDraft:(text:string)=>void;attachments:number}){
 const id=useId(),trigger=useRef<HTMLButtonElement>(null),dialog=useRef<HTMLDialogElement>(null);
 const [open,setOpen]=useState(false),[commands,setCommands]=useState(false);
 const close=()=>{dialog.current?.close();setOpen(false);setCommands(false);trigger.current?.focus();};
 useEffect(()=>{if(!open)return;const element=dialog.current,button=trigger.current;if(element&&button){element.style.bottom=Math.max(8,window.innerHeight-button.getBoundingClientRect().top+8)+'px';element.showModal();}},[open]);
 const run=(action?:()=>void)=>{close();action?.();};
 return <><Button ref={trigger} type="button" variant="ghost" iconOnly icon={<Ellipsis/>} aria-label="Opciones del chat" aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(true)}/>
  {open&&<dialog id={id} ref={dialog} className="chat-options" aria-label="Opciones del chat" onCancel={e=>{e.preventDefault();close();}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();close();}}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
   <div className="chat-options-body">
    <header><strong>Opciones del chat</strong><Button type="button" variant="ghost" iconOnly aria-label="Cerrar opciones" onClick={close}><X/></Button></header>
    <small>Enfoque: {actions.focus&&actions.focus!=='todo'?actions.focus:'general'}</small>
    <Button type="button" variant="ghost" icon={<Paperclip/>} disabled={busy||!onAttach} onClick={()=>run(onAttach)}>Adjuntar archivo</Button>
    <Button type="button" variant="ghost" icon={<Terminal/>} aria-expanded={commands} aria-controls={id+'-commands'} onClick={()=>setCommands(v=>!v)}>Comandos <ChevronDown aria-hidden="true"/></Button>
    {commands&&<div className="chat-options-commands" id={id+'-commands'} role="group" aria-label="Comandos del chat">{['¿Qué tengo pendiente?',...agentFocuses.map(value=>'/'+value),'/nota','/ayuda'].map(command=><Button type="button" variant="ghost" key={command} disabled={busy} onClick={()=>run(()=>onDraft(command))}>{command}</Button>)}</div>}
    <Button type="button" variant="ghost" icon={<Images/>} disabled={!actions.onMedia} onClick={()=>run(actions.onMedia)}>Media</Button>
    <Button type="button" variant="ghost" icon={<Brain/>} disabled={busy||!actions.onCompact||actions.agentReady===false} onClick={()=>run(actions.onCompact)}>Compactar chat</Button>
    {actions.focus&&actions.focus!=='todo'&&<Button type="button" variant="ghost" disabled={busy||!actions.onClearFocus} onClick={()=>run(actions.onClearFocus)}>Quitar enfoque</Button>}
    <small>{attachments} de {maxAttachments} archivos · 6 MB por archivo · 12 MB en total</small>
   </div>
  </dialog>}
 </>;
}
