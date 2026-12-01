import {LoadingState} from './loading.tsx';
import { useEffect, useState } from 'react';
import { Brain, Settings2 } from 'lucide-react';
import { request } from './api.ts';
import { Badge, Button, Surface } from './ui.tsx';
import { PageToolbar } from './page-toolbar.tsx';
import type { CentralAgent } from '../server/agent.ts';
export type AgentStatus=ReturnType<CentralAgent['status']>;
export function AgentSettings({onConnections,onChanged}:{onConnections?:()=>void;onChanged?:()=>void}) {
 const [status,setStatus]=useState<AgentStatus>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{void request<AgentStatus>('/agent').then(setStatus).catch(e=>setError(e.message));},[]);
 const toggle=async()=>{if(!status)return;setBusy(true);setError('');try{setStatus(await request<AgentStatus>('/agent/config',{enabled:!status.enabled,version:status.version}));onChanged?.();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 if(!status&&!error)return <LoadingState variant="form" label="Cargando configuración del agente…"/>;
 return <section className="agent-settings"><PageToolbar label="Mi cerebro" context={<Badge tone={status?.enabled?'success':'neutral'}>{status?.enabled?'Agente activo':'Agente pausado'}</Badge>}>
  <Button disabled={busy||!status||!status.configured&&!status.enabled} onClick={()=>void toggle()}>{status?.enabled?'Pausar agente':'Activar agente'}</Button>
  <Button variant="secondary" icon={<Settings2/>} onClick={onConnections}>Configurar Gemini</Button>
 </PageToolbar>
 <Surface><h2><Brain aria-hidden="true"/>Motor central de CodosBrain</h2><p>Una conversación conectada a tu información, tu memoria y las herramientas de la app.</p>
 {error&&<p role="alert" className="error">{error}</p>}
 <dl className="bot-status-grid"><div><dt>Proveedor</dt><dd>Google Gemini</dd></div><div><dt>Modelo</dt><dd>{status?.model??'Cargando…'}</dd></div><div><dt>Credenciales</dt><dd>{status?.configured?'Configuradas':'Pendientes en Apps conectadas'}</dd></div><div><dt>Uso diario compartido</dt><dd>{status?`${status.usage.attempts} / ${status.dailyLimit} llamadas`:'…'}</dd></div></dl>
 <p>Al activarlo, tus mensajes, el contexto reciente y los registros que consulte se enviarán a Gemini. El límite diario se comparte con correo e importaciones.</p>
 </Surface>
 <div className="connections-grid"><Surface><h3>Consultar</h3><p>Cuentas, tarjetas, movimientos, presupuestos, deudas, inversiones, agenda, suscripciones, memoria, información incorporada del correo y registros de Violeta.</p><p>Los archivos adjuntos se consultan por sus metadatos; la lectura de su contenido binario no está conectada al agente.</p></Surface>
 <Surface><h3>Actuar</h3><p>Crear, editar y borrar registros locales de agenda, finanzas, suscripciones, memoria y Violeta, y ajustar la personalidad del bot.</p><p>Una instrucción clara se ejecuta directamente. Si falta información, hay varios registros posibles o el alcance es ambiguo, el bot pide aclaración o confirmación antes de cambiar datos.</p><p>Las acciones quedan registradas en el chat. Borrar o cancelar un registro local no realiza pagos ni modifica servicios externos.</p></Surface></div>
 <Surface><h3>Personalidad y canales</h3><p>El chat web y tu chat privado autorizado de Telegram utilizan el mismo motor y la personalidad guardada en Configuración → Bot. Revisa allí la recepción y la última respuesta enviada.</p></Surface>
 </section>;
}
