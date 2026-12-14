import { AgentTools } from './agent-tools.ts';
import {clinicalRoutes} from './clinical-http.ts';
import {familyCalendar} from './family-calendar.ts';
import { SubscriptionAnalyzer } from './subscription-import.ts';
import {billingEvents} from '../shared/billing.ts';
import {buildNotifications} from './notifications.ts';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { randomBytes } from 'node:crypto';
import { InputError, type openStore } from './store.ts';
import { GoogleCalendar } from './google-calendar.ts';
import { MarketData } from './market.ts';
import { Gmail } from './gmail.ts';
import { MailProcessor } from './mail-processor.ts';
import { TelegramSettings } from './telegram-settings.ts';
import { TelegramChannel } from './telegram-channel.ts';
import { notesRoutes } from './notes-http.ts';
import { budgetShareRoutes } from './budget-share.ts';
import { verifyPassword } from './access.ts';
import { passwordHashPattern, type AccessConfig } from './runtime.ts';
import { CentralAgent } from './agent.ts';
import type { AgentModel } from './agent-model.ts';
import { parseFocusCommand } from '../shared/agent-focus.ts';
import { isPrivatePath } from './private-paths.ts';

export function validateBinding(host: string | undefined): '127.0.0.1' {
  if (host !== undefined && host !== '127.0.0.1') throw new Error('Solo se permite 127.0.0.1. Despliegue remoto bloqueado.');
  return '127.0.0.1';
}
export function createApp(store: ReturnType<typeof openStore>, { origin, market = new MarketData(store.marketCache), access, agentModel, telegramTransport }: { origin: string; market?: MarketData; access?: AccessConfig; agentModel?:AgentModel; telegramTransport?:typeof fetch }) {
  const url = new URL(origin);
  if (access && !passwordHashPattern.test(access.passwordHash)) throw new Error('Hash de acceso inválido.');
  if (!access?.secure) validateBinding(url.hostname);
  if (url.protocol !== (access?.secure ? 'https:' : 'http:') || url.origin !== origin) throw new Error('Origen inválido.');
  const token = randomBytes(32).toString('hex');
  const cookieName = access?.secure ? '__Host-codos_session' : 'codos_session';
  const cookieOptions = { httpOnly: true, secure: !!access?.secure, sameSite: 'lax' as const, path: '/' };
  const sessionId = (cookie = '') => cookie.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1) ?? '';
  let loginInProgress = false;
  const google = new GoogleCalendar(store.calendarAuth, origin);
  const gmail = new Gmail(store.connectors.auth, origin);
  const processor = new MailProcessor(store, gmail);
  const telegram = new TelegramSettings(store.connectors.telegram);
  const app = express();
  const agent = new CentralAgent(store,agentModel);
  const channel = new TelegramChannel(store,agent,telegramTransport,message=>console.info(message));
  const botStatus=()=>({...telegram.status(),...channel.status()});
  app.locals.telegramChannel = channel;
  app.locals.centralAgent = agent;
  app.locals.mailProcessor = processor;
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'" + (access?.secure ? '' : ' ws://' + url.host) + "; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    if (access?.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    // External links may open the entry page or an individual shared reader.
    // OAuth callbacks also validate one-use state, PKCE and browser binding.
    const oauthCallback = req.method === 'GET' && ['/api/google/callback', '/api/gmail/callback'].includes(req.path);
    const publicNavigation = req.method === 'GET' && (req.path === '/' || /^\/s\/(notas|presupuestos)\/[a-f0-9]{64}$/.test(req.path)) && req.headers['sec-fetch-mode'] === 'navigate' && req.headers['sec-fetch-dest'] === 'document';
    if (req.headers.host !== url.host || (!(oauthCallback || publicNavigation) && ((req.headers.origin !== undefined && req.headers.origin !== origin) || req.headers['sec-fetch-site'] === 'cross-site'))) {
      res.status(403).json({ error: 'Solicitud externa bloqueada.' }); return;
    }
    const session = access ? store.access.read(sessionId(req.headers.cookie), access.passwordHash) : undefined;
    res.locals.session = session;
    const login = !!access && req.path === '/api/access/login' && req.method === 'POST';
    if (!['GET', 'HEAD'].includes(req.method) && (req.headers.origin !== origin || (!login && req.headers['x-codosbrain-token'] !== (access ? session?.csrf ?? '' : token)))) {
      res.status(403).json({ error: 'Origen o token local inválido. Recarga la página.' }); return;
    }
    next();
  });
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  app.use('/api', (req, res, next) => {
    if (access && !res.locals.session && !['/session', '/access/login'].includes(req.path)) { res.status(401).json({ error: 'Inicia sesión para continuar.' }); return; }
    next();
  });
  app.post('/api/access/login', express.json({ limit: '4kb' }), async (req, res) => {
    if (!access) { res.status(404).json({ error: 'Acceso local.' }); return; }
    if (loginInProgress || !store.access.reserveLogin()) { res.setHeader('Retry-After', '900'); res.status(429).json({ error: 'Demasiados intentos. Vuelve a intentarlo en 15 minutos.' }); return; }
    loginInProgress = true;
    try {
      if (!await verifyPassword(req.body?.password, access.passwordHash)) { res.status(401).json({ error: 'No se pudo iniciar sesión. Revisa tu contraseña.' }); return; }
      store.access.revoke(sessionId(req.headers.cookie));
      const session = store.access.create(access.passwordHash);
      res.cookie(cookieName, session.id, { ...cookieOptions, maxAge: session.expires - Date.now() });
      res.json({ authenticated: true, authenticationRequired: true, token: session.csrf });
    } finally { loginInProgress = false; }
  });
  app.post('/api/access/logout', (_req, res) => {
    store.access.revoke(sessionId(_req.headers.cookie));
    res.clearCookie(cookieName, cookieOptions);
    res.json({ saved: true });
  });
  app.use('/api/pappy/write', express.json({ limit: '12mb' }));
  app.use('/api/subscriptions/analyze', express.json({ limit:'256kb' }));
  app.use('/api/chat/attachments', express.json({ limit:'9mb' }));
  app.use('/api/clinical/upload',express.json({limit:'9mb'}));
  app.use('/api/notes', express.json({limit:'384kb'}));
  app.use(express.json({ limit: '32kb' }));
  notesRoutes(app,store);
  clinicalRoutes(app,store);
  app.get('/api/health-profile',(_req,res)=>res.json(store.healthProfile.get()));
  app.post('/api/health-profile',(req,res)=>res.json(store.healthProfile.save(req.body)));
  app.post('/api/chat/attachments',(req,res)=>res.status(201).json(store.documents.upload(req.body)));
  app.get('/api/search', (req,res) => { const query = String(req.query.q ?? '').trim(); if (!query || query.length > 200) { res.status(400).json({error:'Búsqueda inválida.'}); return; } const result = new AgentTools(store).read('search_records', {scope:'all', query, offset:0}); res.json({total:result.total, records:result.records.map(({ref,title}: {ref:string;title:string}) => ({ref,title}))}); });
  app.get('/api/documents',(_req,res)=>res.json(store.documents.list()));
  app.get('/api/documents/:id/file',(req,res)=>{const doc=store.documents.file(req.params.id as string);res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");res.attachment(doc.name).type(doc.mimeType).send(doc.bytes);});
  app.get('/api/chat/context',(_req,res)=>res.json(store.chatMemory.context()??null));
  app.post('/api/chat/compact',async(_req,res)=>res.json(await agent.compact()??null));
  app.get('/api/agent/commands',(_req,res)=>res.json(store.agent.commands()));
  app.post('/api/agent/commands',(req,res)=>{store.agent.setCommand(req.body?.command,req.body?.focus);res.json(store.agent.commands());});
  app.post('/api/agent/focus',(req,res)=>{store.agent.setFocus('web',req.body?.focus);res.json(agent.status());});
  app.get('/api/agent', (_req,res)=>res.json(agent.status()));
  app.get('/api/usage', (_req,res)=>res.json(store.connectors.usageSummary()));
  app.post('/api/agent/config', (req,res)=>res.json(agent.configure(req.body?.enabled,req.body?.version)));
  app.post('/api/agent/actions/:id', (req,res)=>{
    if(!req.body||Object.keys(req.body).some(key=>key!=='confirm'))throw new InputError('La confirmación no admite modificar los datos de la propuesta.');
    res.json(agent.decide(req.params.id as string,req.body.confirm));
  });
  app.get('/api/family-calendar',(req,res)=>res.json(familyCalendar(store.pappy,String(req.query.month??''))));
  app.get('/api/pappy/records', (req, res) => res.json(store.pappy.list(String(req.query.path ?? ''))));
  app.get('/api/pappy/record', (req, res) => res.json(store.pappy.get(String(req.query.path ?? '')) ?? null));
  app.get('/api/pappy/archived', (req, res) => res.json(store.pappy.archived(String(req.query.childId ?? ''))));
  app.post('/api/pappy/write', (req, res) => res.json(store.pappy.write(req.body)));
  app.get('/api/session', (_req, res) => res.json(access
    ? { authenticationRequired: true, authenticated: !!res.locals.session, ...(res.locals.session ? { token: res.locals.session.csrf } : {}) }
    : { token, mode: 'local-sin-ia', authenticationRequired: false, authenticated: true }));
  app.post('/api/subscriptions/analyze',async(req,res)=>{
    if(typeof req.body?.text!=='string'||!req.body.text.trim()||req.body.text.length>40000)throw new InputError('Selecciona un archivo con hasta 40.000 caracteres.');
    const config=store.connectors.config();
    if(!config.apiKey||!config.paidProject)throw new InputError('Configura Gemini en Configuración → Apps conectadas antes de analizar.');
    const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Bogota'});
    if(!store.connectors.reserve(day))throw new InputError('Se alcanzó el límite diario de análisis.');
    const result=await new SubscriptionAnalyzer().analyze(req.body.text,config.apiKey);
    store.connectors.recordTokens(day,result.inputTokens,result.outputTokens);res.json({items:result.items});
  });
  app.get('/api/chat-memory', (_req,res)=>res.json(store.chatMemory.list()));
  app.patch('/api/chat-memory/:id', (req,res)=>res.json(store.chatMemory.edit(req.params.id as string,req.body)));
  app.get('/api/chat-memory/:id/file', (req,res)=>{const id=req.params.id as string;res.type('text/markdown').attachment('memoria-'+id+'.md').send(store.chatMemory.markdown(id));});
  app.get('/api/bot/personality', (_req,res)=>res.json(store.chatMemory.personality()));
  app.post('/api/bot/personality', (req,res)=>res.json(store.chatMemory.setPersonality(req.body)));
  app.get('/api/bot', (_req, res) => res.json(botStatus()));
  app.post('/api/bot', (req, res) => {telegram.configure(req.body);res.json(botStatus());});
  app.post('/api/bot/verify', async (_req, res) => {await telegram.verify();res.json(botStatus());});
  app.post('/api/bot/channel', (req,res)=>{channel.configure(req.body?.enabled,req.body?.version);res.json(botStatus());});
  app.get('/api/connections', (_req, res) => res.json(processor.status()));
  app.post('/api/connections/processor', (req, res) => { processor.invalidate(); store.connectors.configure(req.body); res.json(processor.status()); });
  app.post('/api/connections/enable', (req, res) => {
    if (req.body?.enabled === true && !gmail.status().connected) throw new InputError('Conecta Gmail antes de activar el análisis.');
    processor.invalidate(); store.connectors.enable(req.body?.enabled);
    if (req.body.enabled) void processor.run();
    res.json(processor.status());
  });
  app.post('/api/connections/run', (_req, res) => {
    if (!store.connectors.config().enabled) throw new InputError('Activa el procesamiento antes de actualizar.');
    void processor.run(); res.json(processor.status());
  });
  app.post('/api/gmail/configure', (req, res) => { processor.invalidate(); gmail.configure(req.body); res.json(processor.status()); });
  app.post('/api/gmail/connect', (_req, res) => {
    const flow = gmail.begin();
    res.cookie('codos_gmail_oauth', flow.browserKey, { httpOnly: true, secure: !!access?.secure, sameSite: 'lax', path: '/api/gmail/callback', maxAge: 600_000 });
    res.json({ url: flow.url });
  });
  app.get('/api/gmail/callback', async (req, res) => {
    const browserKey = (req.headers.cookie ?? '').split(';').map(part => part.trim()).find(part => part.startsWith('codos_gmail_oauth='))?.slice('codos_gmail_oauth='.length) ?? '';
    res.clearCookie('codos_gmail_oauth', { httpOnly: true, sameSite: 'lax', path: '/api/gmail/callback' });
    try { await gmail.finish(typeof req.query.state === 'string' ? req.query.state : '', typeof req.query.code === 'string' ? req.query.code : '', browserKey); res.redirect(303, '/?connections=connected'); }
    catch { res.redirect(303, '/?connections=error'); }
  });
  app.post('/api/gmail/disconnect', (_req, res) => { processor.invalidate(); store.connectors.enable(false); gmail.disconnect(); res.json(processor.status()); });
  app.get('/api/information', (_req, res) => res.json({ rows: store.information.list() }));
  app.post('/api/information/:key/retry', (req, res) => { store.information.retry(req.params.key as string); res.json({ saved: true }); });
  app.post('/api/information/:key/dismiss', (req, res) => { store.information.dismiss(req.params.key as string); res.json({ saved: true }); });
  app.post('/api/information/:key/remember', (req, res) => { store.information.remember(req.params.key as string, req.body); res.json({ saved: true }); });
  app.get('/api/reminders', (_req, res) => res.json({ events: [...store.reminders.list(),...billingEvents(store.finance.state().subscriptions)], google: google.status() }));
  app.get('/api/notifications',(_req,res)=>{
    const state=store.notifications.state();
    res.json({items:buildNotifications(store.reminders.list(),store.finance.state(),new Date(),state.preferences.days).map(item=>({...item,...(state.items[item.id]??{read:false,dismissed:false,snoozedUntil:''})})),preferences:state.preferences});
  });
  app.post('/api/notifications/state',(req,res)=>{
    const state=store.notifications.state();
    if(!buildNotifications(store.reminders.list(),store.finance.state(),new Date(),state.preferences.days).some(item=>item.id===req.body?.id))throw new InputError('El aviso ya no está disponible. Actualiza las notificaciones.');
    res.json(store.notifications.update(req.body));
  });
  app.post('/api/notifications/preferences',(req,res)=>res.json(store.notifications.configure(req.body)));
  app.post('/api/reminders', (req, res) => res.status(201).json(store.reminders.create(req.body)));
  app.patch('/api/reminders/:id', (req, res) => res.json(store.reminders.edit(req.params.id as string, req.body)));
  app.post('/api/google/configure', (req, res) => { google.configure(req.body); res.json(google.status()); });
  app.post('/api/google/connect', (_req, res) => {
    const flow = google.begin();
    res.cookie('codos_calendar_oauth', flow.browserKey, { httpOnly: true, secure: !!access?.secure, sameSite: 'lax', path: '/api/google/callback', maxAge: 600_000 });
    res.json({ url: flow.url });
  });
  app.get('/api/google/callback', async (req, res) => {
    const browserKey = (req.headers.cookie ?? '').split(';').map(part => part.trim()).find(part => part.startsWith('codos_calendar_oauth='))?.slice('codos_calendar_oauth='.length) ?? '';
    res.clearCookie('codos_calendar_oauth', { httpOnly: true, sameSite: 'lax', path: '/api/google/callback' });
    try {
      await google.finish(typeof req.query.state === 'string' ? req.query.state : '', typeof req.query.code === 'string' ? req.query.code : '', browserKey);
      res.redirect(303, '/?calendar=connected');
    } catch { res.redirect(303, '/?calendar=error'); }
  });
  app.post('/api/google/disconnect', (_req, res) => { google.disconnect(); res.json(google.status()); });
  app.get('/api/google/calendars', async (_req, res) => res.json({ calendars: await google.calendars() }));
  app.get('/api/google/events', async (req, res) => {
    if (typeof req.query.month !== 'string' || (req.query.calendar !== undefined && typeof req.query.calendar !== 'string')) throw new InputError('Mes o calendario inválido.');
    res.json({ events: await google.events(req.query.month, req.query.calendar as string ?? 'primary') });
  });
  app.get('/api/state', (_req, res) => {
    const expenses = store.listExpenses();
    res.json({ expenses, memories: store.listMemories(), chat: store.listChat(), chatMemoryCount:store.chatMemory.list().length, totalCop: expenses.reduce((total, expense) => total + BigInt(expense.amountCop), 0n).toString() });
  });
  app.post('/api/expenses', (req, res) => res.status(201).json(store.addExpense(req.body)));
  app.get('/api/finance', (_req, res) => res.json(store.finance.state()));
  app.get('/api/market/quotes', async (_req, res) => {
    const symbols = [...new Set(store.finance.state().investments.filter(row => row.marketEnabled).map(row => row.symbol as string))];
    const quotes = await Promise.all(symbols.map(async symbol => {
      try { return { symbol, data: await market.get(symbol, '1d') }; }
      catch { return { symbol, error: 'Cotización no disponible. Se conserva el valor de referencia.' }; }
    }));
    res.json({ quotes, refreshSeconds: 300 });
  });
  app.get('/api/market/:symbol', async (req, res) => {
    const symbol = req.params.symbol as string;
    if (!store.finance.state().investments.some(row => row.marketEnabled && row.symbol === symbol)) throw new InputError('Activo no habilitado en tu portafolio.');
    if (typeof req.query.range !== 'string') throw new InputError('Intervalo obligatorio.');
    res.json(await market.get(symbol, req.query.range));
  });
  budgetShareRoutes(app,store);
  app.post('/api/finance/:operation', (req, res) => res.status(201).json(store.finance.write(req.params.operation as string, req.body)));
  app.post('/api/memories', (req, res) => res.status(201).json(store.addMemory(req.body)));
  app.patch('/api/memories/:id', (req, res) => res.json(store.editMemory(req.params.id as string, req.body)));
  app.post('/api/chat', async (req, res) => {
    const saved = !req.body?.attachmentIds?.length&&typeof req.body?.text==='string'&&req.body.text.trim().startsWith('/')&&!/^\/nota(?:\s|$)/i.test(req.body.text.trim())&&!parseFocusCommand(req.body.text,store.agent.commands()) ? store.sendCommand(req.body) : await agent.send(req.body,'web');
    if (['/activarcorreo', '/pausarcorreo'].includes(saved.text.toLowerCase())) { processor.invalidate(); if (store.connectors.config().enabled) void processor.run(); }
    res.status(201).json(saved);
  });
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));
  const errors: ErrorRequestHandler = (error, _req, res, _next) => {
    const invalid = error instanceof InputError || error instanceof SyntaxError || error?.status === 413;
    res.status(invalid ? (error?.status === 413 ? 413 : 400) : 500).json({ error: invalid ? (error instanceof InputError ? error.message : 'JSON inválido o demasiado grande.') : 'No se pudo completar la operación. Verifica el estado antes de reintentar.' });
  };
  app.use(errors);
  // API and explicit shared readers have already been handled. Protect any downstream asset server.
  app.use((req,res,next)=>{if(isPrivatePath(req.path)){res.status(404).type('text').send('Ruta no encontrada.');return;}next();});
  return app;
}
