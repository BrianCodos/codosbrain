import { InputError, textField } from './store.ts';
import { defaultBotParameters, type BotParameters, type BotStatus } from '../shared/bot-settings.ts';

export interface PrivateBotSettings extends BotParameters { token: string; verifiedAt: string; username: string; botId: string }
export interface BotSettingsRepository { load: () => PrivateBotSettings | undefined; save: (value: PrivateBotSettings) => void }
export class TelegramSettings {
  private repository: BotSettingsRepository;
  private fetcher: typeof fetch;
  constructor(repository: BotSettingsRepository, fetcher: typeof fetch = fetch) { this.repository=repository; this.fetcher=fetcher; }
  private read(): PrivateBotSettings { return this.repository.load() ?? {...defaultBotParameters,token:'',verifiedAt:'',username:'',botId:''}; }
  status(): BotStatus {
    const current = this.read();
    return {name:current.name,chatId:current.chatId,userId:current.userId,timeZone:current.timeZone,version:current.version,
      hasToken:!!current.token,configured:!!current.token && !!current.chatId && !!current.userId,
      verifiedAt:current.verifiedAt,username:current.username,botId:current.botId,receiving:false};
  }
  configure(input: BotParameters & {token?:string}): BotStatus {
    const previous = this.read();
    if (input?.version !== previous.version) throw new InputError('La configuración cambió. Recarga antes de guardar.');
    const name = textField(input.name,'Nombre del bot',64);
    const token = input.token === undefined || input.token === '' ? previous.token : textField(input.token,'Token',200);
    if (!/^[1-9]\d{4,19}:[A-Za-z0-9_-]{30,100}$/.test(token)) throw new InputError('Token de Telegram inválido. Copia el token completo de BotFather.');
    const validId = (value:unknown) => typeof value === 'string' && (value === '' || (/^[1-9]\d{0,15}$/.test(value) && Number.isSafeInteger(Number(value))));
    if (!validId(input.chatId) || !validId(input.userId) || input.chatId !== input.userId) throw new InputError('Usa el mismo ID numérico para tu usuario y su chat privado de Telegram.');
    const timeZone = textField(input.timeZone,'Zona horaria',80);
    try {new Intl.DateTimeFormat('es-CO',{timeZone}).format();} catch {throw new InputError('Zona horaria inválida. Usa un identificador como America/Bogota.');}
    const sameToken = token === previous.token;
    this.repository.save({name,token,chatId:input.chatId,userId:input.userId,timeZone,version:previous.version+1,
      verifiedAt:sameToken?previous.verifiedAt:'',username:sameToken?previous.username:'',botId:sameToken?previous.botId:''});
    return this.status();
  }
  async verify(): Promise<BotStatus> {
    const current = this.read();
    if (!current.token) throw new InputError('Guarda el token antes de verificarlo.');
    let result: any;
    try {
      const response = await this.fetcher(`https://api.telegram.org/bot${current.token}/getMe`, {method:'POST',redirect:'error',signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error('verification');
      result = await response.json();
      if (!result.ok || result.result?.is_bot !== true || !Number.isSafeInteger(result.result.id) || result.result.id <= 0 || typeof result.result.username !== 'string' || !/^[a-zA-Z0-9_]{5,64}$/.test(result.result.username)) throw new Error('verification');
    } catch {
      if (this.read().version === current.version) this.repository.save({...current,verifiedAt:'',username:'',botId:'',version:current.version+1});
      throw new InputError('No se pudo verificar con Telegram. Revisa el token y la conexión e inténtalo de nuevo.');
    }
    if (this.read().version !== current.version) throw new InputError('La configuración cambió durante la verificación. Vuelve a verificar.');
    this.repository.save({...current,username:result.result.username,botId:String(result.result.id),verifiedAt:new Date().toISOString(),version:current.version+1});
    return this.status();
  }
}
