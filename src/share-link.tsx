import {InputControl} from './form-controls.tsx';
import {useEffect,useRef,useState} from 'react';
import {Copy,Link2,Unlink,X} from 'lucide-react';
import {Button} from './ui.tsx';
import {request} from './api.ts';

interface ShareState {path:string|null}
export function ShareLink({endpoint,title,onClose,description='Cualquier persona con el enlace podrá leer el contenido actualizado y abrir sus adjuntos.'}:{endpoint:string;title:string;onClose:()=>void;description?:string}){
  const dialog=useRef<HTMLDialogElement>(null), field=useRef<HTMLInputElement>(null);
  const [state,setState]=useState<ShareState>(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[copied,setCopied]=useState(false);
  useEffect(()=>{
    const previousFocus=document.activeElement as HTMLElement|null;
    dialog.current?.showModal();
    let active=true;
    request<ShareState>(endpoint).then(s=>{if(active)setState(s);}).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;previousFocus?.focus();};
  },[endpoint]);
  async function toggle(enabled:boolean){
    setBusy(true);setError('');setCopied(false);
    try{setState(await request<ShareState>(endpoint,{enabled}));}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  const url=state?.path ? new URL(state.path,window.location.origin).href : '';
  async function copy(){
    try{await navigator.clipboard.writeText(url);setCopied(true);}
    catch{field.current?.select();setError('Selecciona y copia el enlace.');}
  }
  return <dialog ref={dialog} className="share-dialog" aria-labelledby="share-title" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
    <header><h2 id="share-title">Compartir enlace</h2><Button aria-label="Cerrar" iconOnly icon={<X/>} variant="ghost" onClick={onClose} disabled={busy}/></header>
    <strong>{title}</strong>
    <p>{description}</p>
    {state && (url ? <>
      <label>Enlace de lectura<InputControl ref={field} value={url} readOnly onFocus={e=>e.target.select()}/></label>
      <a href={url} target="_blank" rel="noopener noreferrer">Ver como destinatario ↗</a>
      <div className="share-actions"><Button onClick={copy} icon={<Copy/>}>{copied?'Copiado':'Copiar enlace'}</Button>
        <Button variant="secondary" disabled={busy} onClick={()=>void toggle(false)} icon={<Unlink/>}>Revocar enlace</Button></div>
    </> : <Button icon={<Link2/>} disabled={busy} onClick={()=>void toggle(true)}>Activar enlace de lectura</Button>)}
    {window.location.hostname==='127.0.0.1'&&<small>En esta instalación local, el enlace se abre en este equipo.</small>}
    {error&&<p role="alert">{error}</p>}
  </dialog>;
}
