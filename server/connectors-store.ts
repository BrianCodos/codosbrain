import type { DatabaseSync } from 'node:sqlite';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Credentials } from './google-calendar.ts';
import { InputError, textField } from './store.ts';
import type { PrivateBotSettings } from './telegram-settings.ts';
import { defaultBotParameters } from '../shared/bot-settings.ts';
import { environmentAuth, type DeploymentSecrets } from './deployment-env.ts';
import { geminiPricing, priceUsage, type ApiUsageSummary, type TokenUsage } from '../shared/api-usage.ts';

export const GEMINI_MODEL = geminiPricing.model;
export interface ProcessorConfig { apiKey: string; enabled: boolean; dailyLimit: number; paidProject: boolean }
export interface SyncState { cursor: string; lastSync: string }
export function connectorsStore(db: DatabaseSync, owner: string, filename: string, secrets:DeploymentSecrets={}) {
  db.exec('CREATE TABLE IF NOT EXISTS connectors (owner TEXT NOT NULL, key TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(owner,key))');
  let encryptionKey: Buffer | undefined = secrets.encryptionKey;
  function key() {
    if (!encryptionKey) {
      if (filename === ':memory:') encryptionKey = randomBytes(32);
      else {
        const path = filename + '.connectors-key';
        if (!existsSync(path)) writeFileSync(path, randomBytes(32), { mode: 0o600, flag: 'wx' });
        encryptionKey = readFileSync(path);
      }
      if (encryptionKey.length !== 32) throw new InputError('La clave local de conexiones no está disponible.');
    }
    return encryptionKey;
  }
  function read<T>(name: string): T | undefined {
    const row = db.prepare('SELECT payload FROM connectors WHERE owner=? AND key=?').get(owner, name); if (!row) return;
    try { const [iv, tag, payload] = String(row.payload).split('.').map(v => Buffer.from(v, 'base64')); const cipher = createDecipheriv('aes-256-gcm', key(), iv); cipher.setAuthTag(tag); return JSON.parse(Buffer.concat([cipher.update(payload), cipher.final()]).toString('utf8')); }
    catch { throw new InputError('No se pudo abrir la configuración de conexiones. Conserva la clave local junto con la base.'); }
  }
  function write(name: string, value: unknown) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key(), iv);
    const payload = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
    db.prepare('INSERT INTO connectors VALUES(?,?,?) ON CONFLICT(owner,key) DO UPDATE SET payload=excluded.payload').run(owner, name, [iv, cipher.getAuthTag(), payload].map(v => v.toString('base64')).join('.'));
  }
  const config = (): ProcessorConfig => {
    const saved=read<ProcessorConfig>('processor') ?? { apiKey: '', enabled: false, dailyLimit: 100, paidProject: false };
    return {...saved,apiKey:secrets.geminiApiKey??saved.apiKey,paidProject:secrets.paidProject??saved.paidProject};
  };
  const saveProcessor=(value:ProcessorConfig)=>write('processor',{...value,apiKey:secrets.geminiApiKey?'':value.apiKey});
  const telegramLoad=()=>{
    const saved=read<PrivateBotSettings>('telegram-bot');
    if(!secrets.telegramToken)return saved;
    const previous=saved??{...defaultBotParameters,token:'',verifiedAt:'',username:'',botId:''};
    return {...previous,token:secrets.telegramToken,...(previous.token!==secrets.telegramToken?{verifiedAt:'',username:'',botId:''}:{})};
  };
  return {
    telegram: { load: telegramLoad, save: (value: PrivateBotSettings) => {
      if(secrets.telegramToken&&value.token!==secrets.telegramToken)throw new InputError('El token de Telegram se administra en las variables de entorno.');
      write('telegram-bot',value);
    } },
    auth: environmentAuth({ load: () => read<Credentials>('gmail-auth') ?? null, save: (value: Credentials) => write('gmail-auth', value) },secrets.google),
    calendarAuth: environmentAuth({load:()=>read<Credentials>('calendar-auth')??null,save:(value:Credentials)=>write('calendar-auth',value)},secrets.google),
    config,
    configure(input: { apiKey?: string; dailyLimit: number; paidProject: boolean }) {
      const previous = config();
      if(secrets.geminiApiKey&&input.apiKey&&input.apiKey!==secrets.geminiApiKey)throw new InputError('La clave de Gemini se administra en las variables de entorno.');
      const apiKey = input?.apiKey ? textField(input.apiKey, 'Clave Gemini', 300) : previous.apiKey;
      if (!apiKey || !Number.isInteger(input?.dailyLimit) || input.dailyLimit < 1 || input.dailyLimit > 1000 || input.paidProject !== true) throw new InputError('Configura una clave, un proyecto de pago y un límite diario entre 1 y 1000 análisis.');
      saveProcessor({ apiKey, dailyLimit: input.dailyLimit, paidProject: true, enabled: false });
    },
    enable(enabled: boolean) { if (typeof enabled !== 'boolean') throw new InputError('Estado inválido.'); const current = config(); if (enabled && (!current.apiKey||!current.paidProject)) throw new InputError('Configura Gemini con un proyecto de pago antes de activar.'); saveProcessor({ ...current, enabled }); },
    sync: (account: string) => read<SyncState>('sync:' + account),
    saveSync: (account: string, value: SyncState) => write('sync:' + account, value),
    usage(day: string): { attempts: number; inputTokens: number; outputTokens: number } { return read('usage:' + day) ?? { attempts: 0, inputTokens: 0, outputTokens: 0 }; },
    usageSummary(now = new Date()): ApiUsageSummary {
      const timeZone = 'America/Bogota';
      const day = now.toLocaleDateString('en-CA', {timeZone}), month = day.slice(0, 7);
      const total: TokenUsage = {attempts: 0, inputTokens: 0, outputTokens: 0};
      const rows = db.prepare('SELECT key FROM connectors WHERE owner=? AND key>=? AND key<=? ORDER BY key')
        .all(owner, 'usage:' + month + '-01', 'usage:' + day);
      for (const row of rows) {
        const usage = read<TokenUsage>(String(row.key));
        if (usage) for (const field of ['attempts', 'inputTokens', 'outputTokens'] as const) total[field] += usage[field];
      }
      return {model: GEMINI_MODEL, day, month, timeZone, updatedAt: now.toISOString(),
        dailyLimit: config().dailyLimit, today: priceUsage(this.usage(day)), monthToDate: priceUsage(total), pricing: geminiPricing};
    },
    reserve(day: string) { const usage = this.usage(day); if (usage.attempts >= config().dailyLimit) return false; write('usage:' + day, { ...usage, attempts: usage.attempts + 1 }); return true; },
    recordTokens(day: string, inputTokens: number, outputTokens: number) { const usage = this.usage(day); write('usage:' + day, { ...usage, inputTokens: usage.inputTokens + inputTokens, outputTokens: usage.outputTokens + outputTokens }); },
  };
}
