import { createHash, randomBytes } from 'node:crypto';
import { InputError, textField } from './store.ts';
export interface Credentials { clientId: string; clientSecret: string; accessToken?: string; refreshToken?: string; expiresAt?: number }
export interface GoogleAuthStore { load(): Credentials | null; save(value: Credentials): void }
export class GoogleOAuth {
  private auth: GoogleAuthStore;
  private origin: string;
  private transport: typeof fetch;
  protected generation = 0;
  private pending?: { state: string; verifier: string; browserKey: string; expires: number };
  private refreshing?: Promise<string>;
  private options: { scope: string; callback: string };
  constructor(auth: GoogleAuthStore, origin: string, transport: typeof fetch, options: { scope: string; callback: string }) { this.auth = auth; this.origin = origin; this.transport = transport; this.options = options; }
  status(): { configured: boolean; connected: boolean } { const auth = this.auth.load(); return { configured: !!auth?.clientId, connected: !!auth?.refreshToken }; }
  configure(input: { clientId: string; clientSecret: string }) {
    const clientId = textField(input?.clientId, 'ID de cliente', 250), clientSecret = textField(input?.clientSecret, 'Secreto de cliente', 250);
    if (!/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)) throw new InputError('ID de cliente Google inválido. Usa un cliente de escritorio.');
    if (this.status().connected) throw new InputError('Desconecta Google antes de cambiar de cliente.');
    this.generation++; this.pending = undefined; this.auth.save({ clientId, clientSecret });
  }
  begin() {
    const auth = this.auth.load(); if (!auth) throw new InputError('Primero configura tu cliente OAuth de escritorio.');
    const state = randomBytes(32).toString('base64url'), verifier = randomBytes(32).toString('base64url'), browserKey = randomBytes(32).toString('base64url');
    this.pending = { state, verifier, browserKey, expires: Date.now() + 10 * 60_000 };
    const params = new URLSearchParams({ client_id: auth.clientId, redirect_uri: this.origin + this.options.callback, response_type: 'code', scope: this.options.scope, state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent select_account' });
    return { url: 'https://accounts.google.com/o/oauth2/v2/auth?' + params, browserKey };
  }
  async finish(state: string, code: string, browserKey: string) {
    const pending = this.pending;
    if (!pending || pending.expires < Date.now() || pending.state !== state || pending.browserKey !== browserKey) throw new InputError('La autorización venció o no corresponde a este navegador. Vuelve a conectar.');
    this.pending = undefined;
    if (!code) throw new InputError('Google no autorizó el acceso.');
    const auth = this.auth.load()!, generation = this.generation;
    const data = await this.tokenRequest({ client_id: auth.clientId, client_secret: auth.clientSecret, code, code_verifier: pending.verifier, redirect_uri: this.origin + this.options.callback, grant_type: 'authorization_code' });
    if (generation !== this.generation) throw new InputError('La conexión cambió; vuelve a conectar.');
    if (typeof data.refresh_token !== 'string' || !data.refresh_token || !this.options.scope.split(' ').every(scope => String(data.scope ?? '').split(' ').includes(scope))) throw new InputError('Faltan permisos de lectura o autorización sin conexión. Vuelve a conectar y acepta los permisos solicitados.');
    this.auth.save({ ...auth, accessToken: data.access_token, refreshToken: data.refresh_token, expiresAt: Date.now() + Number(data.expires_in) * 1000 });
  }
  disconnect() {
    const auth = this.auth.load(); this.generation++; this.pending = undefined; this.refreshing = undefined;
    if (auth) this.auth.save({ clientId: auth.clientId, clientSecret: auth.clientSecret });
  }
  protected async send(url: string, init: RequestInit): Promise<Response> {
    try { return await this.transport(url, { ...init, signal: AbortSignal.timeout(15_000), redirect: 'error' }); }
    catch { throw new InputError('No se pudo contactar con Google. Los datos locales siguen disponibles.'); }
  }
  private async tokenRequest(params: Record<string, string>): Promise<any> {
    const response = await this.send('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString() });
    if (!response.ok) throw new InputError('Google no pudo autorizar la conexión. Revisa el cliente y vuelve a conectar.');
    const data = await response.json() as any;
    if (typeof data.access_token !== 'string' || !data.access_token || !Number.isFinite(data.expires_in) || data.expires_in < 0) throw new InputError('Respuesta de autorización de Google inválida.');
    return data;
  }
  protected async accessToken(): Promise<string> {
    const auth = this.auth.load(); if (!auth?.refreshToken) throw new InputError('Conecta Google para consultar datos.');
    if (auth.accessToken && (auth.expiresAt ?? 0) > Date.now() + 60_000) return auth.accessToken;
    if (this.refreshing) return this.refreshing;
    const generation = this.generation;
    const operation = (async () => {
      const data = await this.tokenRequest({ client_id: auth.clientId, client_secret: auth.clientSecret, refresh_token: auth.refreshToken!, grant_type: 'refresh_token' });
      if (generation !== this.generation) throw new InputError('La conexión cambió; vuelve a consultar.');
      this.auth.save({ ...auth, accessToken: data.access_token, expiresAt: Date.now() + Number(data.expires_in) * 1000 });
      return data.access_token as string;
    })();
    this.refreshing = operation;
    try { return await operation; } finally { if (this.refreshing === operation) this.refreshing = undefined; }
  }
}
