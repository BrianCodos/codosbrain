import {maxAttachments,maxMessageAttachmentBytes} from '../shared/attachment-limits.ts';
import {ClinicalHistoryView} from './clinical-history.tsx';
import {HealthInfo} from './health-info.tsx';
import {AgentCommands} from './agent-commands.tsx';
import {LoadingState,useViewMotion} from './loading.tsx';
import {useNavigationHistory} from './navigation-history.ts';
import {ChatMedia} from './chat-media.tsx';
import {NotificationCenter} from './notifications.tsx';
import {MobileHeader,MobileBottomNav,useMobileViewport} from './mobile-shell.tsx';
import { ChatMemories, BotPersonality } from './chat-memory.tsx';
import { AppHeader,NavigationSearch } from './app-header.tsx';
import { ApiUsagePanel } from './api-usage-panel.tsx';
import {Documents,readChatFile} from './documents.tsx';
import {Notes} from './notes.tsx';
import {attachmentOnlyMessage} from '../shared/chat-input.ts';
import type {DocumentRecord} from '../server/documents.ts';
import type {ChatMemoryDocument} from '../server/chat-memory.ts';
import {useChatWidth,ChatResizeHandle} from './chat-resize.tsx';
import type {CSSProperties} from 'react';
import { NavigationShortcuts, PinView, useNavigationShortcuts } from './recent-links.tsx';
import { ThemeToggle } from './theme.tsx';
import { MessageSquare, Plus, RefreshCw } from 'lucide-react';
import { BotSettings } from './bot-settings.tsx';
import { AgentSettings, type AgentStatus } from './agent-settings.tsx';
import { Connections } from './connections.tsx';
import { Overview } from './overview.tsx';
import { BreadcrumbNav } from './breadcrumb-nav.tsx';
import { Button } from './ui.tsx';
import { SectionTools, PageToolbar, ViewSwitcher, ToolbarAction } from './page-toolbar.tsx';
import { useEffect, useState, useRef, lazy, Suspense, Fragment } from 'react';
import type { FormEvent } from 'react';
import type { ChatEntry, Memory } from '../server/store.ts';
import { pendingKey, request, type State } from './api.ts';
import { MemoryEdit } from './memory-edit.ts';
import { Chat,ChatComposer } from './chat.tsx';
import { Subscriptions } from './subscriptions.tsx';
import { Memories } from './memories.tsx';
import { Reminders } from './reminders.tsx';
import { Finance, money, type FinanceState } from './finance.tsx';
import { ContextSidebar, sectionLabel, contextual, initialSelection, sections, selectPage, SectionIcon, type Section } from './navigation.tsx';
import { FocusToggle, SidebarNavItem, usePanelLayout } from './panel-controls.tsx';

const PappyWorkspace=lazy(()=>import('./pappy-workspace.tsx').then(module=>({default:module.PappyWorkspace})));
export function App() {
  const layout = usePanelLayout();
  const chatWidth=useChatWidth();
  const [notificationTarget,setNotificationTarget]=useState({day:'',revision:0});
  const [attachments,setAttachments]=useState<DocumentRecord[]>([]);
  const [outgoing,setOutgoing]=useState<{text:string;attachments:DocumentRecord[];status:'sending'|'failed';error?:string}|null>(null);
  const sending=useRef(false),uploading=useRef(false);
  const [compactMemory,setCompactMemory]=useState<ChatMemoryDocument|null>(null);
  const calendarReturn = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('calendar');
  const connectionsReturn = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('connections');
  const mobile=useMobileViewport();
  const [mobileSearchOpen,setMobileSearchOpen]=useState(false);
  const [mobileScreen,setMobileScreen]=useState<'chat'|'app'>(()=>calendarReturn||connectionsReturn?'app':'chat');
  const mobileChat=mobile&&mobileScreen==='chat';
  const [section, setSection] = useState<Section>(connectionsReturn ? 'Configuración' : calendarReturn ? 'Calendario' : 'Mi espacio');
  const [selection, setSelection] = useState(() => connectionsReturn ? selectPage(initialSelection, 'Configuración', 'Apps conectadas') : calendarReturn ? selectPage(initialSelection, 'Calendario', 'Configuración') : initialSelection);
  const [state, setState] = useState<State | null>(null);
  const [finance, setFinance] = useState<FinanceState | null>(null);
  const [selectedBudget, setSelectedBudget] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [mediaOpen,setMediaOpen]=useState(false);
  const [agentStatus,setAgentStatus] = useState<AgentStatus|null>(null);
  const [agentRevision,setAgentRevision] = useState(0);
  const [editing, setEditing] = useState<MemoryEdit | null>(null);
  const page = selection[section];
  const shortcuts=useNavigationShortcuts(mobileChat?{section:'Mi espacio',page:'Conversación'}:{section,page});
  const route={section,page,budget:section==='Mis finanzas'&&page==='Presupuestos'?selectedBudget:'',screen:mobile?mobileScreen:('app' as const),media:section==='Mi espacio'&&page==='Conversación'&&mediaOpen};
  const history=useNavigationHistory(JSON.stringify(route),route,previous=>{
    setSection(previous.section);setSelection(value=>selectPage(value,previous.section,previous.page));
    setSelectedBudget(previous.budget);setMobileScreen(previous.screen);setMediaOpen(previous.media);setNotice('');
  });
  const pageElement=useRef<HTMLDivElement>(null);
  useViewMotion(pageElement,section+':'+page);
  const fullChat = mobileChat||section==='Mi espacio'&&page==='Conversación';

  async function refresh() {
    const [fresh, financial, agent, memory] = await Promise.all([
      request<State>('/state'), request<FinanceState>('/finance'),request<AgentStatus>('/agent'),request<ChatMemoryDocument|null>('/chat/context'),
    ]);
    const current = fresh.memories.find(memory => memory.id === editing?.base.id);
    if (current) editing?.observe(current);
    setState(fresh);
    setAgentStatus(agent);
    setCompactMemory(memory);
    setFinance({ ...financial, budgets: [...(financial.budgets ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
  }
  useEffect(() => { refresh().catch(error => setError(error.message)); }, []);
  async function execute(work: () => Promise<void>, successNotice='Datos actualizados y verificados.') {
    setBusy(true); setError(''); setNotice('');
    try {
      await work();
      setNotice(successNotice);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Error de conexión.');
    } finally { setBusy(false); }
  }
  async function create<T>(path: string, body: Record<string, unknown>): Promise<T> {
    const pending = pendingKey(path, body);
    const saved = await request<T>(path, { ...body, idempotencyKey: pending.key });
    await refresh(); pending.complete();
    return saved;
  }
  function submitMemory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    void execute(async () => {
      if (editing) await editing.save((id, body) => request<Memory>('/memories/' + id, body, 'PATCH'), refresh);
      else await create('/memories', fields);
      setEditing(null); form.reset();
    });
  }
  function send(event: FormEvent) {
    event.preventDefault();
    if(!draft.trim()&&!attachments.length)return;
    void deliver(draft.trim()||attachmentOnlyMessage,attachments);
  }
  async function deliver(text:string,files:DocumentRecord[]){
    if(sending.current||uploading.current||busy)return;
    sending.current=true;setBusy(true);setError('');setNotice('');
    setOutgoing({text,attachments:files,status:'sending'});setDraft('');setAttachments([]);
    if(mobile)setMobileScreen('chat');
    try{
      const body={text,attachmentIds:files.map(file=>file.id)},pending=pendingKey('/chat',body);
      const saved=await request<ChatEntry>('/chat',{...body,idempotencyKey:pending.key});
      pending.complete();
      setState(previous=>previous?{...previous,chat:[...previous.chat.filter(entry=>entry.id!==saved.id),saved]}:previous);
      setOutgoing(null);
      if(saved.agent?.actions.some(action=>action.status==='applied'))setAgentRevision(n=>n+1);
      const destination = saved.navigate === 'Finanzas' ? 'Mis finanzas' : saved.navigate;
      if (destination && sections.includes(destination as Section)) setSection(destination as Section);
      if (saved.text.toLowerCase() === '/correo') {setSection('Configuración');setSelection(previous => selectPage(previous, 'Configuración', 'Apps conectadas'));}
      if (['/activarcorreo', '/pausarcorreo'].includes(saved.text.toLowerCase())) setSelection(previous => selectPage(previous, 'Configuración', 'Apps conectadas'));
      await refresh().catch(()=>setError('El mensaje se guardó, pero no se pudieron actualizar las demás vistas.'));
    }catch(error){setOutgoing({text,attachments:files,status:'failed',error:error instanceof Error?error.message:'No se pudo confirmar el envío.'});setDraft(text===attachmentOnlyMessage?'':text);setAttachments(files);}
    finally{sending.current=false;setBusy(false);}
  }
  function uploadFiles(files:File[]){if(uploading.current||sending.current||busy)return;uploading.current=true;void execute(async()=>{try{
    if(files.length+attachments.length>maxAttachments)throw new Error('Puedes adjuntar hasta 10 archivos por mensaje.');
    if(files.reduce((n,f)=>n+f.size,attachments.reduce((n,f)=>n+f.size,0))>maxMessageAttachmentBytes)throw new Error('Los adjuntos pueden sumar hasta 12 MB.');
    for(const file of files){const body=await readChatFile(file),saved=await request<DocumentRecord>('/chat/attachments',body);setAttachments(previous=>[...previous,saved]);}
  }finally{uploading.current=false;}},'');}
  function navigate(destination: Section) { setSection(destination); setNotice(''); setMobileScreen('app'); if(destination==='Mi espacio')setSelection(previous=>selectPage(previous,'Mi espacio','Resumen')); }
  const configureAgent=()=>{navigate('Configuración');setSelection(previous=>selectPage(previous,'Configuración','Mi cerebro'));setChatOpen(false);};
  const openConversation=()=>{if(mobile)setMobileScreen('chat');else{navigate('Mi espacio');setSelection(previous=>selectPage(previous,'Mi espacio','Conversación'));}setChatOpen(false);};
  const openMobileApp=()=>{setMobileScreen('app');if(section==='Mi espacio'&&page==='Conversación')setSelection(previous=>selectPage(previous,'Mi espacio','Resumen'));};
  const chat = <Chat onClearFocus={()=>void execute(async()=>{setAgentStatus(await request<AgentStatus>('/agent/focus',{focus:'todo'}));},'Enfoque general.')} mobile={mobile} hideComposer={mobile} entries={state?.chat ?? []} draft={draft} onDraft={setDraft} onSend={send} busy={busy || !state} error={error} focus={agentStatus?.focus}
    outgoing={outgoing} onRetry={()=>{if(outgoing?.status==='failed')void deliver(outgoing.text,outgoing.attachments);}} onMedia={()=>setMediaOpen(true)}
    attachments={attachments} onFiles={uploadFiles} onRemoveFile={id=>setAttachments(previous=>previous.filter(f=>f.id!==id))} compactMemory={compactMemory} onCompact={()=>void execute(async()=>{await request('/chat/compact',{});await refresh();},'Memoria interna actualizada.')}
    agentReady={agentStatus?agentStatus.configured&&agentStatus.enabled:undefined} onConfigure={configureAgent}
    referenceLabels={Object.fromEntries([...(finance?.accounts??[]),...(finance?.cards??[]),...(finance?.budgets??[])].map(row=>[row.id,row.name]))}
    onDecide={(id,confirm)=>void execute(async()=>{await request('/agent/actions/'+id,{confirm});await refresh();setAgentRevision(n=>n+1);})}/>;
  return <div style={{'--chat-panel-width':chatWidth.width+'px'} as CSSProperties} className={`app-shell${section === 'Mis finanzas' ? ' finance-shell' : ''}`} data-home={section === 'Mi espacio'||section==='Notificaciones'} data-mobile-chat={mobileChat} data-primary-collapsed={false} data-context-collapsed={mobile?false:layout.panels.context} data-focus-mode={!mobile&&layout.focused}>
    {mobile?<MobileHeader searchOpen={mobileSearchOpen} onSearch={()=>setMobileSearchOpen(value=>!value)} notifications={<NotificationCenter compact onOpen={(target,targetPage,date)=>{setNotificationTarget(previous=>({day:date??'',revision:previous.revision+1}));navigate(target);setSelection(previous=>selectPage(previous,target,targetPage));}}/>} shortcuts={shortcuts} chat={mobileChat} section={section} page={page} onChat={openConversation} onApp={openMobileApp} onNavigate={(target,targetPage)=>{if(target==='Mi espacio'&&targetPage==='Conversación')openConversation();else{navigate(target);setSelection(previous=>selectPage(previous,target,targetPage));if(target==='Mis finanzas'&&targetPage==='Presupuestos')setSelectedBudget('');}}}/>:<AppHeader onNavigate={(target, targetPage) => { navigate(target); setSelection(previous => selectPage(previous, target, targetPage)); }}>      <div className="topbar"><div className="topbar-actions"><NotificationCenter compact onOpen={(target,targetPage,date)=>{setNotificationTarget(previous=>({day:date??'',revision:previous.revision+1}));navigate(target);setSelection(previous=>selectPage(previous,target,targetPage));}}/><ThemeToggle /><FocusToggle layout={layout} /><Button className="secondary compact chat-toggle" aria-label="Conversación lateral" title="Conversación lateral" aria-controls="conversation-panel" disabled={fullChat} aria-expanded={chatOpen&&!fullChat} onClick={() => setChatOpen(value => !value)}><MessageSquare size={18} aria-hidden="true" /></Button></div></div></AppHeader>}
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    
    {mobile&&<div id="mobile-search" className={`mobile-search ${mobileSearchOpen?"is-open":""}`} inert={!mobileSearchOpen} aria-hidden={!mobileSearchOpen}><NavigationSearch globalSearch active={mobileSearchOpen} onClose={()=>setMobileSearchOpen(false)} onNavigate={(target,targetPage)=>{if(target==='Mi espacio'&&targetPage==='Conversación')openConversation();else{navigate(target);setSelection(previous=>selectPage(previous,target,targetPage));}}}/></div>}
    {!mobile&&<aside id="primary-sidebar" className="sidebar" inert={layout.focused} aria-label="Menú principal">
      <nav aria-label="Navegación principal">
        {sections.filter(s=>s!=='Notificaciones').map(name => <Fragment key={name}>{name==='Configuración'&&<NotificationCenter mode="navigation" selected={section==='Notificaciones'} onOpen={(target,targetPage)=>{navigate(target);setSelection(previous=>selectPage(previous,target,targetPage));}}/>}<SidebarNavItem label={sectionLabel(name)} icon={<SectionIcon section={name} />} collapsed={false} disabled={busy} aria-current={name === section && !(name==='Mi espacio'&&fullChat) ? 'page' : undefined}
          onClick={() => navigate(name)} />{name==='Mi espacio'&&<SidebarNavItem label="Conversación" icon={<MessageSquare className="nav-icon"/>} collapsed={false} disabled={busy} aria-current={fullChat?'page':undefined} onClick={openConversation}/>}</Fragment>)}
      </nav>
      <NavigationShortcuts model={shortcuts} disabled={busy} onNavigate={(target,targetPage)=>{navigate(target);setSelection(previous=>selectPage(previous,target,targetPage));if(target==='Mis finanzas'&&targetPage==='Presupuestos')setSelectedBudget('');}}/>
      <ApiUsagePanel refreshKey={state?.chat.length ?? 0}/>
    </aside>}
    {!mobileChat&&section!=='Mi espacio'&&section!=='Notificaciones'&&<ContextSidebar section={section} selected={page} busy={busy} collapsed={mobile?false:layout.panels.context} focused={!mobile&&layout.focused} onToggle={() => layout.toggle('context')} finance={finance ?? undefined}
      onSelect={value => { if (section === 'Mis finanzas' && value === 'Presupuestos') setSelectedBudget(''); setSelection(previous => selectPage(previous, section, value)); }}
      budgets={finance?.budgets?.filter(row => !row.archived)} selectedBudget={selectedBudget}
      onBudgetSelect={id => { setSelectedBudget(id); setSelection(previous => selectPage(previous, 'Mis finanzas', 'Presupuestos')); }} />}
    {mobileChat?<main id="contenido" className="mobile-chat-screen" aria-busy={busy} tabIndex={-1}>
      {!state&&!error?<LoadingState variant="page" label="Cargando conversación…"/>:mediaOpen?<ChatMedia entries={state?.chat??[]} onClose={()=>setMediaOpen(false)}/>:chat}
      {!state&&error&&<Button variant="secondary" busy={busy} onClick={()=>void execute(refresh)}>Reintentar carga</Button>}
    </main>:<main id="contenido" aria-busy={busy} tabIndex={-1} className={!mobile&&chatOpen&&!fullChat ? 'with-conversation' : undefined}>

      <SectionTools breadcrumb={<BreadcrumbNav section={section} page={page} busy={busy} actions={<PinView model={shortcuts} disabled={busy}/>}
        detail={section === 'Mis finanzas' && page === 'Presupuestos' && selectedBudget ? finance?.budgets?.find(row => row.id === selectedBudget)?.name : undefined}
        onNavigate={(target, targetPage) => { navigate(target); setSelection(previous => selectPage(previous, target, targetPage)); if (target === 'Mis finanzas' && targetPage === 'Presupuestos') setSelectedBudget(''); }}
        canBack={history.canBack} onBack={history.back} />}>
      <div className="page" ref={pageElement}>
        {(section === 'Configuración' && page !== 'Mi cerebro') && <PageToolbar label={page} >
          {page === 'Memoria' && <ViewSwitcher label="Vistas de memoria" value={selection.Memoria} options={contextual.Memoria.map(value=>({value,label:value==='Todas'?'Manuales':value}))} onChange={value=>setSelection(previous=>selectPage(previous,'Memoria',value))} disabled={busy}/>}
          {page === 'Memoria' ? <ToolbarAction label="Nueva memoria" icon={<Plus />} onClick={() => { setEditing(null); setSelection(previous => selectPage(previous, 'Memoria', 'Crear')); }} disabled={busy} /> : <ToolbarAction label="Actualizar" icon={<RefreshCw />} disabled={busy} onClick={() => void execute(refresh)} />}
        </PageToolbar>}
        {error && <div role="alert" className="error">{error} Si se interrumpió el guardado, actualiza antes de reintentar; no se confirma éxito.</div>}
        {notice && <p role="status" className="notice">{notice}</p>}
        {!state && !error && <LoadingState variant="page" label="Cargando tu espacio…"/>}
        {!state && error && <Button variant="secondary" busy={busy} onClick={()=>void execute(refresh)}>Reintentar carga</Button>}
        {state&&<>
        {section==='Notificaciones'&&<NotificationCenter mode="page" onOpen={(target,targetPage,date)=>{setNotificationTarget(previous=>({day:date??'',revision:previous.revision+1}));navigate(target);setSelection(previous=>selectPage(previous,target,targetPage));}}/>}

        <div hidden={section !== 'Mi espacio'}>
          <div hidden={selection['Mi espacio'] !== 'Resumen'}><Overview onChat={openConversation} state={state} finance={finance} visible={section === 'Mi espacio' && page === 'Resumen'} onOpen={(target, targetPage) => { navigate(target); setSelection(previous => selectPage(previous, target, targetPage)); }} /></div>
          {fullChat&&<div className="agent-conversation"><PageToolbar label="Conversación"><Button variant="secondary" aria-pressed={mediaOpen} onClick={()=>setMediaOpen(value=>!value)}>Media</Button><Button variant="secondary" onClick={configureAgent}>Configurar agente</Button></PageToolbar>{mediaOpen?<ChatMedia entries={state.chat} onClose={()=>setMediaOpen(false)}/>:chat}</div>}

        </div>
        <div hidden={section !== 'Mi espacio'}>


        </div>
        <div hidden={section !== 'Mis finanzas' && !(section === 'Calendario' && page === 'Calendario de pagos')}>
          {finance && <Finance onOpenBilling={()=>{navigate('Suscripciones');setSelection(previous=>selectPage(previous,'Suscripciones','Activas'));}} data={finance} page={section === 'Calendario' && page === 'Calendario de pagos' ? page : selection['Mis finanzas']} refresh={refresh} busy={busy} execute={execute} onBusy={setBusy}
            selectedBudget={selectedBudget} onSelectBudget={setSelectedBudget}
            onNavigate={value => { if (value === 'Calendario de pagos') { navigate('Calendario'); setSelection(previous => selectPage(previous, 'Calendario', value)); return; } if (value === 'Presupuestos') setSelectedBudget(''); setSelection(previous => selectPage(previous, 'Mis finanzas', value)); }} />}
        </div>
        {section === 'Calendario' && page !== 'Calendario de pagos' && <Reminders initialDay={notificationTarget.day} onOpenBilling={()=>{navigate('Suscripciones');setSelection(previous=>selectPage(previous,'Suscripciones','Activas'));}} key={`${agentRevision}:${notificationTarget.revision}`} page={selection.Calendario} onBusy={setBusy} />}
        {section === 'Salud' && (page==='Info'?<HealthInfo/>:page==='Historia clínica'?<ClinicalHistoryView key="self" subject="self" name="Brian"/>:<Reminders key={page + agentRevision} page={page} onBusy={setBusy} />)}
        {section === 'Pappy' && <Suspense fallback={<LoadingState variant="page" label="Cargando Hijos…"/>}><PappyWorkspace page={page} onNavigate={value=>setSelection(previous=>selectPage(previous,'Pappy',value))}/></Suspense>}
        {section === 'Suscripciones' && finance && <Subscriptions onCalendar={()=>{navigate('Calendario');setSelection(previous=>selectPage(previous,'Calendario','Calendario de pagos'));}} cards={finance.cards ?? []} rows={finance.subscriptions ?? []} page={page} refresh={refresh} onBusy={setBusy}
          save={(operation, body) => create('/finance/' + operation, body)} />}
        <div hidden={section !== 'Configuración' || page !== 'Memoria'}>
          {section === 'Configuración' && page === 'Memoria' && selection.Memoria === 'Conversaciones' && <ChatMemories revision={state?.chat.length ?? 0}/>}
          {selection.Memoria !== 'Conversaciones' && <Memories memories={state?.memories ?? []} editing={editing} busy={busy || !state} page={selection.Memoria}
            submit={submitMemory} setEditing={memory => {
              setEditing(memory ? new MemoryEdit(memory) : null);
              setSelection(previous => selectPage(previous, 'Memoria', 'Crear'));
            }} />}
        </div>
        {section==='Notas'&&<Notes page={page} revision={state?.chat.length??0} onChat={note=>{setAttachments(note.files);setDraft('Consulta la nota «'+note.title+'». ');openConversation();}}/>}
        {section==='Documentos'&&<Documents revision={state?.chat.length??0} onChat={doc=>{setAttachments([doc]);setDraft('Consulta este documento: ');openConversation();}}/>}
        <div hidden={section !== 'Configuración' || page === 'Memoria'} className="panel">
          <section hidden={selection.Configuración !== 'Actividad'} className="panel">
            <h2>Actividad local</h2>
            {state && !state.chat.length && !state.memories.length && !finance?.movements.length && <p>Sin actividad registrada.</p>}
            {[
              ...(state?.chat ?? []).map(row => ({ id: row.id, date: row.createdAt, text: 'Comando: ' + row.text })),
              ...(state?.memories ?? []).map(row => ({ id: row.id, date: row.updatedAt, text: 'Memoria: ' + row.text })),
              ...(finance?.movements ?? []).map(row => ({ id: row.id, date: row.createdAt, text: 'Movimiento: ' + row.concept })),
            ].sort((a, b) => b.date.localeCompare(a.date)).map(row => <p key={row.id}>{new Date(row.date).toLocaleString('es-CO')} · {row.text}</p>)}
          </section>
          {section==='Configuración'&&page==='Comandos'&&<AgentCommands/>}

          {section === 'Configuración' && selection.Configuración === 'Mi cerebro' && <AgentSettings onChanged={()=>void refresh().catch(e=>setError(e.message))} onConnections={()=>setSelection(previous=>selectPage(previous,'Configuración','Apps conectadas'))}/>}
          {section === 'Configuración' && selection.Configuración === 'Bot' && <><BotSettings /><BotPersonality /></>}
          {section === 'Configuración' && selection.Configuración === 'Apps conectadas' && <Connections />}
          <section hidden={selection.Configuración !== 'General'}><h2>General</h2><p>Aplicación en español, moneda financiera COP. Cambia entre el tema marfil y el modo oscuro desde {mobile?'el menú':'la barra superior'}. El proveedor se configura en Apps conectadas y el agente se activa en Mi cerebro.</p><p>El acceso privado se configura en el servidor. Almacenamiento local · disco sin cifrar · sin backups automáticos configurados.</p>{mobile&&section==='Configuración'&&page==='General'&&<ApiUsagePanel refreshKey={state?.chat.length??0}/>}</section>
          <section hidden={selection.Configuración !== 'Privacidad'}><h2>Privacidad</h2><p>Al activar el agente, tus mensajes, el contexto reciente y los registros consultados se envían a Google Gemini. El análisis de correo y archivos utiliza el mismo proveedor cuando lo habilitas. Telegram recibe mensajes del usuario y chat privado autorizados y devuelve allí las respuestas del agente; puedes pausar el canal en Bot. No se transmiten datos a OpenAI, bancos ni Firebase. El acceso privado se configura en el servidor; la instalación local sin contraseña solo escucha en 127.0.0.1. La app está preparada para un propietario, sin garantía multiusuario.</p></section>
          <section hidden={selection.Configuración !== 'Almacenamiento'}><h2>Almacenamiento</h2><p>SQLite local. Correos y datos personales sin cifrado. Las credenciales nuevas de Gmail, Gemini y Telegram usan cifrado con una clave en este equipo; el acceso al disco permite acceder a ambos. Conserva la base y su archivo .connectors-key juntos en tus respaldos. Sin backups ni borrados automáticos.</p></section>
        </div>
        </>}
      </div>
      </SectionTools>
    </main>}
    {mobile&&<footer className="mobile-bottom-dock">
      <div className="mobile-composer-dock"><ChatComposer mobile options={{focus:agentStatus?.focus,onMedia:()=>setMediaOpen(true),onCompact:()=>void execute(async()=>{await request('/chat/compact',{});await refresh();},'Memoria interna actualizada.'),onClearFocus:()=>void execute(async()=>{setAgentStatus(await request<AgentStatus>('/agent/focus',{focus:'todo'}));},'Enfoque general.'),agentReady:agentStatus?agentStatus.configured&&agentStatus.enabled:undefined}} draft={draft} onDraft={setDraft} onSend={send} busy={busy||!state} attachments={attachments} onFiles={uploadFiles} onRemoveFile={id=>setAttachments(previous=>previous.filter(file=>file.id!==id))}/></div>
      <MobileBottomNav active={mobileChat?'Conversación':section==='Mi espacio'?page:''} onNavigate={targetPage=>{if(targetPage==='Conversación')openConversation();else{navigate('Mi espacio');setSelection(previous=>selectPage(previous,'Mi espacio',targetPage));}}}/>
    </footer>}
    {!mobile&&<aside id="conversation-panel" className="conversation-panel" aria-label="Panel de conversación" data-open={chatOpen&&!fullChat} aria-hidden={!chatOpen||fullChat} inert={!chatOpen||fullChat} onKeyDown={event => { if (event.key === 'Escape') { setChatOpen(false); document.querySelector<HTMLButtonElement>('[aria-controls="conversation-panel"]')?.focus(); } }}>
      <ChatResizeHandle resize={chatWidth}/>
      <header><h2>Conversación</h2><Button className="secondary compact" aria-label="Cerrar conversación" onClick={() => { setChatOpen(false); document.querySelector<HTMLButtonElement>('[aria-controls="conversation-panel"]')?.focus(); }}>×</Button></header>
      {!fullChat&&chat}
    </aside>}
  </div>;
}


