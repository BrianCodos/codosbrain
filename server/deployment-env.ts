import type { Credentials, GoogleAuthStore } from './google-oauth.ts';

export interface DeploymentSecrets {
  encryptionKey?: Buffer;
  geminiApiKey?: string;
  paidProject?: boolean;
  google?: {clientId:string;clientSecret:string};
  telegramToken?: string;
}
/** Environment is injected once at startup, never read by client modules. */
export function deploymentSecrets(env:NodeJS.ProcessEnv):DeploymentSecrets {
  const value=(name:string)=>env[name]?.trim()||undefined;
  const clientId=value('GOOGLE_CLIENT_ID'),clientSecret=value('GOOGLE_CLIENT_SECRET');
  if ((clientId||clientSecret)&&(!clientId||!clientSecret||!/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId))) throw new Error('Configura GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET juntos con un cliente OAuth web.');
  const encoded=value('CODOS_CONNECTORS_KEY');
  const encryptionKey=encoded?Buffer.from(encoded,'base64'):undefined;
  if(encoded&&(encryptionKey?.length!==32||encryptionKey.toString('base64')!==encoded))throw new Error('CODOS_CONNECTORS_KEY debe contener 32 bytes aleatorios en base64.');
  const paid=value('GEMINI_PAID_PROJECT');
  if(paid!==undefined&&!['true','false'].includes(paid))throw new Error('GEMINI_PAID_PROJECT debe ser true o false.');
  const telegramToken=value('TELEGRAM_BOT_TOKEN');
  if(telegramToken&&!/^[1-9]\d{4,19}:[A-Za-z0-9_-]{30,100}$/.test(telegramToken))throw new Error('TELEGRAM_BOT_TOKEN inválido.');
  return {encryptionKey,geminiApiKey:value('GEMINI_API_KEY'),paidProject:paid===undefined?undefined:paid==='true',google:clientId&&clientSecret?{clientId,clientSecret}:undefined,telegramToken};
}

/** Tokens remain bound to the client ID. Render owns client credentials. */
export function environmentAuth(repository:GoogleAuthStore,credentials?:DeploymentSecrets['google']):GoogleAuthStore {
  if(!credentials)return repository;
  return {
    load() {const saved=repository.load();return {...(saved?.clientId===credentials.clientId?saved:{}),...credentials};},
    save(value:Credentials) {
      if(value.clientId!==credentials.clientId||value.clientSecret!==credentials.clientSecret)throw new Error('Este cliente de Google se administra en las variables de entorno.');
      repository.save({...value,clientSecret:''});
    },
  };
}
