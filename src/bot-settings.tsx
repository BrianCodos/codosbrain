import {InputControl} from './form-controls.tsx';
import {LoadingState} from './loading.tsx';
import { useEffect, useState, type FormEvent } from 'react';
import { Bot, ShieldCheck, KeyRound } from 'lucide-react';
import { Badge, Button, Disclosure, Surface } from './ui.tsx';
import { request } from './api.ts';
import { defaultBotParameters, type BotParameters, type BotStatus } from '../shared/bot-settings.ts';

export function BotSettings({ api = request }: { api?:typeof request }) {
  const [status,setStatus]=useState<BotStatus|null>(null);
  const [fields,setFields]=useState<BotParameters>(defaultBotParameters);
  const [token,setToken]=useState('');
  const [busy,setBusy]=useState(false), [error,setError]=useState(''), [notice,setNotice]=useState('');
  useEffect(()=>{
    let current=true;
    api<BotStatus>('/bot').then(value=>{if(current){setStatus(value);setFields(value);}}).catch(e=>{if(current)setError(e.message);});
    return ()=>{current=false;};
  },[api]);
  const dirty=!!token || !!status && (['name','chatId','userId','timeZone'] as const).some(key=>fields[key]!==status[key]);
  useEffect(()=>{if(dirty||busy)return;let current=true;const timer=setInterval(()=>{void api<BotStatus>('/bot').then(value=>{if(current)setStatus(value);}).catch(()=>{});},5000);return()=>{current=false;clearInterval(timer);};},[api,dirty,busy]);
  const stamp=(value?:string)=>value?new Date(value).toLocaleString('es-CO',{timeZone:status?.timeZone}):'Todavía no';
  async function toggleChannel(){if(!status)return;setBusy(true);setError('');try{setStatus(await api<BotStatus>('/bot/channel',{enabled:status.receiverEnabled===false,version:status.channelVersion??0}));}catch(e){setError(e instanceof Error?e.message:'No se pudo cambiar el canal.');}finally{setBusy(false);}}
  const change=(key:keyof BotParameters,value:string)=>{setFields(previous=>({...previous,[key]:value}));setNotice('');};
  async function save(event:FormEvent) {
    event.preventDefault();if(!status || busy)return;
    setBusy(true);setError('');setNotice('');
    try {
      const value=await api<BotStatus>('/bot',{name:fields.name,chatId:fields.chatId,userId:fields.userId,timeZone:fields.timeZone,token,version:status.version});
      setStatus(value);setFields(value);setToken('');setNotice('Configuración guardada.');
    } catch(e){setError(e instanceof Error?e.message:'No se pudo guardar.');}
    finally{setBusy(false);}
  }
  async function verify() {
    setBusy(true);setError('');setNotice('');
    try {setStatus(await api<BotStatus>('/bot/verify',{}));setNotice('Token verificado con Telegram.');}
    catch(e){setError(e instanceof Error?e.message:'No se pudo verificar.');try{setStatus(await api<BotStatus>('/bot'));}catch{/* Keep original error. */}}
    finally{setBusy(false);}
  }
  async function reload() {
    setBusy(true);setError('');setNotice('');
    try{const value=await api<BotStatus>('/bot');setStatus(value);setFields(value);setToken('');}catch(e){setError(e instanceof Error?e.message:'No se pudo cargar.');}finally{setBusy(false);}
  }
  if(!status&&!error)return <LoadingState variant="form" label="Cargando configuración del bot…"/>;
  return <div className="bot-settings">
    <div className="connection-summary"><div><h2><Bot aria-hidden="true" />Tu bot de Telegram</h2><p>Un canal personal para CodosBrain, con acceso limitado a tu chat privado.</p></div>
      <Badge tone={status?.verifiedAt?'success':'neutral'}>{!status?'Cargando…':status.verifiedAt?'Token verificado':status.hasToken?'Token guardado':'Sin configurar'}</Badge></div>
    {error && <div role="alert" className="error">{error} <Button variant="ghost" size="sm" disabled={busy} onClick={()=>void reload()}>Recargar configuración</Button></div>}
    {notice && <p role="status" className="notice">{notice}</p>}
    <form aria-label="Configurar bot de Telegram" onSubmit={save}>
      <fieldset disabled={busy || !status} className="bot-settings-fields">
        <div className="connections-grid">
          <Surface><h3><KeyRound aria-hidden="true" />Identidad y credenciales</h3><div className="connector-form">
            <label>Nombre en CodosBrain<InputControl value={fields.name} onChange={e=>change('name',e.target.value)} required maxLength={64}/></label>
            <label>Token de BotFather<InputControl type="password" value={token} onChange={e=>{setToken(e.target.value);setNotice('');}} required={!status?.hasToken} maxLength={200} autoComplete="new-password" spellCheck={false} placeholder={status?.hasToken?'Vacío para conservar el token guardado':'Pega aquí el token de tu bot'}/></label>
            <small>El nombre es local. El usuario de Telegram se obtiene al verificar el token.</small>
          </div></Surface>
          <Surface><h3><ShieldCheck aria-hidden="true" />Acceso personal</h3><div className="connector-form">
            <label>ID de usuario autorizado<InputControl inputMode="numeric" pattern="[1-9][0-9]*" value={fields.userId} onChange={e=>change('userId',e.target.value)} maxLength={16} placeholder="Tu ID numérico de Telegram"/></label>
            <label>ID del chat privado<InputControl inputMode="numeric" pattern="[1-9][0-9]*" value={fields.chatId} onChange={e=>change('chatId',e.target.value)} maxLength={16} placeholder="El mismo ID de tu usuario"/></label>
            <small>Para esta configuración personal, ambos IDs deben coincidir. Puedes dejarlos vacíos mientras preparas el acceso.</small>
            <label>Zona horaria<InputControl value={fields.timeZone} onChange={e=>change('timeZone',e.target.value)} required maxLength={80} placeholder="America/Bogota"/></label>
          </div></Surface>
        </div>
        <div className="bot-settings-actions"><Button type="submit" busy={busy}>Guardar configuración</Button><Button type="button" variant="secondary" disabled={!status?.hasToken || dirty || busy} onClick={()=>void verify()}>Verificar token con Telegram</Button>{dirty && <small>Guarda los cambios antes de verificar.</small>}</div>
      </fieldset>
    </form>
    <Surface><h3>Estado del canal</h3><dl className="bot-status-grid">
      <div><dt>Usuario del bot</dt><dd>{status?.username?'@'+status.username:'Por verificar'}</dd></div>
      <div><dt>Acceso personal</dt><dd>{status?.configured?'Parámetros completos':'Pendiente de configurar'}</dd></div>
      <div><dt>Última verificación</dt><dd>{status?.verifiedAt?new Date(status.verifiedAt).toLocaleString('es-CO',{timeZone:status.timeZone}):'Sin verificar'}</dd></div>
      <div><dt>Recepción de mensajes</dt><dd>{status?.receiverEnabled===false?'Pausada':status?.channelError?'Reintentando conexión':status?.receiving?'Activa':status?.configured&&status.verifiedAt?'Conectando…':'Completa y verifica los parámetros'}</dd></div>
      <div><dt>Última conexión</dt><dd>{stamp(status?.lastPollAt)}</dd></div>
      <div><dt>Último mensaje recibido</dt><dd>{stamp(status?.lastReceivedAt)}</dd></div>
      <div><dt>Última respuesta enviada</dt><dd>{stamp(status?.lastSentAt)}</dd></div>
    </dl>{status?.channelError&&<p role="alert" className="error">{status.channelError}</p>}
    <Button type="button" variant="secondary" disabled={busy||dirty||!status?.configured||!status.verifiedAt} onClick={()=>void toggleChannel()}>{status?.receiverEnabled===false?'Activar recepción':'Pausar recepción'}</Button>
    <p className="muted">Abre tu bot en Telegram y envía /start. Solo tu usuario y chat privado autorizados pueden consultar y gestionar CodosBrain. Para preguntas y acciones, activa el agente en Mi cerebro.</p></Surface>
    <Disclosure label="Cómo preparar tu bot"><ol>
      <li>Abre <a href="https://t.me/BotFather" target="_blank" rel="noreferrer">BotFather</a> en Telegram y crea tu bot con /newbot.</li>
      <li>Copia el token en este formulario, guarda y pulsa Verificar token con Telegram.</li>
      <li>Añade tu ID numérico como usuario autorizado y chat privado. Guarda de nuevo para completar los parámetros de acceso.</li>
    </ol><p>Verificar token comprueba la identidad del bot. Con los parámetros completos, la recepción se inicia automáticamente y muestra su estado arriba. El token se guarda cifrado y no se devuelve al navegador.</p></Disclosure>
  </div>;
}
