import {InputControl} from './form-controls.tsx';
import {LoadingState} from './loading.tsx';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Brain, LockKeyhole, LogOut } from 'lucide-react';
import { request } from './api.ts';
import { clearPrivateSession } from './session-privacy.ts';
import { Button, Surface } from './ui.tsx';

interface Session { authenticated: boolean; authenticationRequired: boolean }
const AccessContext = createContext<{ logout: () => Promise<void> } | null>(null);
export function LogoutButton() {
  const access = useContext(AccessContext);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!access) return null;
  return <><Button variant="ghost" iconOnly icon={<LogOut/>} aria-label="Cerrar sesión" title="Cerrar sesión" busy={busy}
    onClick={async () => {setBusy(true);setError('');try {await access.logout();} catch {setError('No se pudo cerrar la sesión. Inténtalo de nuevo.');} finally {setBusy(false);} }}/>{error && <span role="alert">{error}</span>}</>;
}
export function AccessBoundary({children}: {children:ReactNode}) {
  const [session,setSession] = useState<Session>();
  const [error,setError] = useState('');
  const [password,setPassword] = useState('');
  const [busy,setBusy] = useState(false);
  const check = async () => {setError('');try {setSession(await request<Session>('/session'));} catch {setError('No se pudo contactar con CodosBrain.');}};
  useEffect(()=>{
    void check();
    const expired = () => {setSession({authenticationRequired:true,authenticated:false});setPassword('');};
    const restored = (event: PageTransitionEvent) => {if(event.persisted) {setSession(undefined);void check();}};
    window.addEventListener('codos:unauthorized',expired);
    window.addEventListener('pageshow',restored);
    return ()=>{window.removeEventListener('codos:unauthorized',expired);window.removeEventListener('pageshow',restored);};
  },[]);
  if(session?.authenticated) return <AccessContext.Provider value={session.authenticationRequired ? {logout:async()=>{await request('/access/logout',{});clearPrivateSession();setSession({authenticationRequired:true,authenticated:false});setPassword('');}} : null}>{children}</AccessContext.Provider>;
  if(!session&&!error)return <main className="access-page"><LoadingState variant="page" label="Abriendo tu espacio…"/></main>;
  return <main className="access-page"><Surface className="access-card" aria-labelledby="access-title">
    <div className="access-brand"><Brain aria-hidden="true"/> CodosBrain</div>
    <LockKeyhole className="access-symbol" aria-hidden="true"/>
    <h1 id="access-title">Tu espacio personal</h1><p>Todo lo importante, en un solo lugar.</p>
    {session ? <form className="access-form" onSubmit={async event=>{event.preventDefault();setBusy(true);setError('');try {setSession(await request<Session>('/access/login',{password}));setPassword('');} catch(cause) {setError((cause as Error).message);} finally {setBusy(false);}}}>
      <label>Contraseña<InputControl type="password" autoComplete="current-password" required maxLength={256} value={password} onChange={event=>setPassword(event.target.value)}/></label>
      <Button type="submit" busy={busy}>{busy?'Entrando…':'Entrar'}</Button>
    </form> : <p role="status">{error?'Conexión pendiente':'Abriendo tu espacio…'}</p>}
    {error && <p role="alert" className="access-error">{error}</p>}
    {!session && error && <Button variant="secondary" onClick={()=>void check()}>Reintentar</Button>}
  </Surface></main>;
}
