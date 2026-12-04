import {InputControl} from './form-controls.tsx';
import {LoadingState} from './loading.tsx';
import { useEffect, useState, type FormEvent } from 'react';
import { request } from './api.ts';
import { Badge, Button, Disclosure, Surface } from './ui.tsx';
import type { MailProcessor } from '../server/mail-processor.ts';

type Status = ReturnType<MailProcessor['status']>;
export function Connections({ api = request }: { api?: typeof request }) {
  const [status, setStatus] = useState<Status | null>(null), [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false);
  const [clientId, setClientId] = useState(''), [clientSecret, setClientSecret] = useState(''), [apiKey, setApiKey] = useState(''), [dailyLimit, setDailyLimit] = useState(100), [paidProject, setPaidProject] = useState(false);
  useEffect(() => {
    let current = true;
    const refresh = () => api<Status>('/connections').then(data => { if (current) setStatus(data); }).catch(e => { if (current) setError(e.message); });
    void refresh(); const timer = setInterval(() => { void refresh(); }, 15000);
    if (new URLSearchParams(window.location.search).get('connections') === 'error') setError('Google no completó la autorización. Revisa el cliente y vuelve a conectar.');
    return () => { current = false; clearInterval(timer); };
  }, [api]);
  async function work(action: () => Promise<void>) { setBusy(true); setError(''); setNotice(''); try { await action(); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setBusy(false); } }
  const mutation = (path: string, body: unknown) => work(async () => { setStatus(await api<Status>(path, body)); setNotice('Configuración guardada.'); });
  function oauth(event: FormEvent) { event.preventDefault(); void work(async () => { setStatus(await api<Status>('/gmail/configure', { clientId, clientSecret })); setClientSecret(''); setNotice('Cliente guardado. Ya puedes conectar tu cuenta.'); }); }
  function gemini(event: FormEvent) { event.preventDefault(); void work(async () => { setStatus(await api<Status>('/connections/processor', { apiKey, dailyLimit, paidProject })); setApiKey(''); setNotice('Gemini configurado. El procesamiento queda pausado hasta que lo actives.'); }); }
  if(!status&&!error)return <LoadingState variant="form" label="Cargando conexiones…"/>;
  return <div className="connections-workspace">
    {error && <p role="alert" className="error">{error}</p>}{notice && <p role="status" className="notice">{notice}</p>}
    <Surface className="connection-summary"><div><h2>Tu correo alimenta CodosBrain</h2><p>Información con origen visible, organizada automáticamente en tu agenda y memoria.</p></div><Badge tone={status?.enabled ? 'success' : 'neutral'}>{status?.enabled ? 'Procesamiento activado' : 'Procesamiento pausado'}</Badge></Surface>
    <div className="connections-grid">
      <Surface><h2>1. Conecta Gmail</h2><p><Badge tone={status?.gmail.connected ? 'success' : 'neutral'}>{status?.gmail.connected ? 'Gmail conectado' : 'Gmail sin conectar'}</Badge></p>
        <p>Permiso de lectura. La primera activación empieza con los mensajes que lleguen desde ese momento.</p>
        {status?.gmail.connected ? <Button variant="secondary" busy={busy} onClick={() => void mutation('/gmail/disconnect', {})}>Desconectar Gmail</Button> : <>
          {status?.gmail.configured && <Button busy={busy} onClick={() => void work(async () => { const flow = await api<{ url: string }>('/gmail/connect', {}); window.location.assign(flow.url); })}>Conectar con Google</Button>}
          <form aria-label="Configurar Gmail" onSubmit={oauth} className="connector-form">
            <label>ID del cliente de Google<InputControl value={clientId} onChange={e => setClientId(e.target.value)} required autoComplete="off" maxLength={250} disabled={busy} /></label>
            <label>Secreto del cliente<InputControl type="password" value={clientSecret} onChange={e => setClientSecret(e.target.value)} required autoComplete="new-password" maxLength={250} disabled={busy} /></label>
            <Button variant="secondary" busy={busy}>Guardar cliente de Gmail</Button>
          </form>
        </>}
        <Disclosure label="Cómo obtener el cliente de Google"><ol><li>En Google Cloud, crea un proyecto o usa uno propio y habilita Gmail API.</li><li>Configura Google Auth Platform para uso personal y añade tu correo como usuario de prueba.</li><li>En producción, crea un cliente OAuth de tipo Aplicación web y registra el origen de esta app con /api/gmail/callback como URI de redirección. Guarda su ID y secreto en Render o en este formulario. En local puedes usar un cliente de escritorio.</li><li>Guarda el cliente, pulsa Conectar con Google y acepta el permiso de lectura de Gmail.</li></ol><p>La autorización de prueba puede caducar y necesitar reconexión. Esta conexión es independiente de la de Gmail en Codex y de Google Calendar.</p><a href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noreferrer">Abrir Google Cloud</a></Disclosure>
      </Surface>
      <Surface><h2>2. Configura el análisis</h2><p><Badge tone={status?.configured ? 'success' : 'neutral'}>{status?.configured ? 'Gemini configurado' : 'Falta configurar Gemini'}</Badge></p>
        <p>Al activar, se enviarán a Google Gemini el asunto, remitente y contenido del correo para extraer información. Modelo: Gemini 3.1 Flash-Lite.</p>
        <form aria-label="Configurar Gemini" onSubmit={gemini} className="connector-form">
          <label>Clave de Gemini<InputControl type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} required={!status?.configured} autoComplete="new-password" maxLength={300} disabled={busy} placeholder={status?.configured ? 'Vacía para conservar la clave' : ''} /></label>
          <label>Límite diario de análisis<InputControl type="number" min={1} max={1000} value={dailyLimit} onChange={e => setDailyLimit(Number(e.target.value))} required disabled={busy} /></label>
          <label className="connector-check"><InputControl type="checkbox" checked={paidProject} onChange={e => setPaidProject(e.target.checked)} required disabled={busy} />La clave pertenece a un proyecto de pago de Gemini.</label>
          <Button variant="secondary" busy={busy}>Guardar configuración de Gemini</Button>
        </form>
        <p className="muted">El límite cuenta intentos, incluidos reintentos; no es un tope monetario de Google. La app no puede comprobar la facturación del proyecto.</p>
        <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noreferrer">Crear clave en Google AI Studio</a>
      </Surface>
    </div>
    <Surface><h2>3. Procesamiento automático</h2>
      <p>Consulta novedades cada cinco minutos mientras el servidor esté encendido, aunque cierres esta página. Conserva pendientes al reiniciar.</p>
      <div className="connection-metrics"><p><strong>{status?.queued ?? 0}</strong> En cola</p><p><strong>{status?.saved ?? 0}</strong> Incorporados</p><p><strong>{status?.review ?? 0}</strong> Por revisar</p><p><strong>{status?.usage.attempts ?? 0} / {status?.dailyLimit ?? 100}</strong> Análisis hoy</p></div>
      <p className="muted">{status?.running ? 'Procesando…' : status?.lastRun ? `Última consulta: ${new Date(status.lastRun).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}` : 'Todavía no se ha realizado una consulta.'} · Tokens registrados hoy: {status?.usage.inputTokens ?? 0} entrada / {status?.usage.outputTokens ?? 0} salida.</p>
      {status?.error && <p role="alert" className="error">{status.error}</p>}
      <div className="quick-actions"><Button busy={busy} disabled={!status?.gmail.connected || !status.configured} onClick={() => void mutation('/connections/enable', { enabled: !status?.enabled })}>{status?.enabled ? 'Pausar procesamiento' : 'Activar procesamiento automático'}</Button><Button variant="secondary" busy={busy || status?.running} disabled={!status?.enabled} onClick={() => void mutation('/connections/run', {})}>Consultar ahora</Button></div>
      <p className="muted">Esta primera versión analiza texto. Adjuntos, cambios de información existente y casos ambiguos quedan por revisar. Registra vencimientos y notas; no realiza pagos ni modifica Gmail.</p>
    </Surface>
  </div>;
}
