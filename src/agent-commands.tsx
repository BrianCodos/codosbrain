import {useEffect,useState,type FormEvent} from 'react';
import {agentFocuses,type AgentFocus} from '../shared/agent-focus.ts';
import {request} from './api.ts';
import {Button,Surface} from './ui.tsx';
import {InputControl,SelectControl,Field} from './form-controls.tsx';
import {LoadingState} from './loading.tsx';
export function AgentCommands(){
 const [aliases,setAliases]=useState<Record<string,AgentFocus>>(),[command,setCommand]=useState(''),[focus,setFocus]=useState<AgentFocus>('violeta'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;request<Record<string,AgentFocus>>('/agent/commands').then(rows=>{if(active)setAliases(rows);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 async function save(name:string,target:AgentFocus|null){setBusy(true);setError('');try{setAliases(await request('/agent/commands',{command:name,focus:target}));setCommand('');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 function submit(event:FormEvent){event.preventDefault();void save(command.trim().replace(/^\//,''),focus);}
 return <Surface className="agent-command-settings"><h2>Comandos de sección</h2><p>Envía un comando solo o seguido de tu petición: <strong>/hijos ¿con quién está hoy?</strong>. El enfoque se mantiene hasta cambiarlo o quitarlo con <strong>/todo</strong> o el botón del chat.</p><div className="agent-command-list">{agentFocuses.map(value=><span key={value}><code>/{value}</code>{value==='todo'?' · búsqueda global':''}</span>)}<span><code>/hijos</code> · familia</span><span><code>/calendario</code> · alias de /agenda</span></div>
  <h3>Comandos personalizados</h3><p>Crea hasta 20 alias para tus secciones. Por ejemplo, /familia → Hijos. No consumen IA al cambiar el enfoque.</p>
  {error&&<p role="alert">{error}</p>}{!aliases&&!error?<LoadingState variant="list" label="Cargando comandos…"/>:<>
   <form onSubmit={submit} className="agent-command-form"><Field label="Comando" hint="Sin espacios: letras, números y guiones.">{binding=><InputControl {...binding} value={command} onChange={e=>setCommand(e.target.value)} placeholder="familia" required maxLength={31}/>}</Field><Field label="Enfoque">{binding=><SelectControl {...binding} value={focus} onChange={e=>setFocus(e.target.value as AgentFocus)}>{agentFocuses.map(value=><option key={value} value={value}>{value==='todo'?'Global':value}</option>)}</SelectControl>}</Field><Button type="submit" disabled={busy||!aliases}>Guardar comando</Button></form>
   <ul className="agent-command-aliases">{Object.entries(aliases??{}).map(([name,target])=><li key={name}><code>/{name}</code><span>→ {target}</span><Button variant="ghost" size="sm" disabled={busy} onClick={()=>{setCommand(name);setFocus(target);}}>Editar</Button><Button variant="ghost" size="sm" disabled={busy} aria-label={'Eliminar comando /'+name} onClick={()=>void save(name,null)}>Eliminar</Button></li>)}</ul></>}
  <p>Otros comandos: /nota guarda una nota; /gastos consulta el total; /inicio abre Mi espacio; /ayuda muestra ayuda; /correo, /activarcorreo y /pausarcorreo gestionan el análisis de correo.</p>
 </Surface>;
}
