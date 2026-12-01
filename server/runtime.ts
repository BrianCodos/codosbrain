import { isAbsolute, relative, resolve } from 'node:path';

export const passwordHashPattern = /^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{128}$/;
export interface AccessConfig { passwordHash: string; secure: boolean }
export function runtimeConfig(env: NodeJS.ProcessEnv, root: string) {
  const production = env.NODE_ENV === 'production';
  const port = Number(env.PORT ?? 3030);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Puerto inválido (1024–65535).');
  const host = env.HOST ?? '127.0.0.1';
  if (production ? !['127.0.0.1', '0.0.0.0'].includes(host) : host !== '127.0.0.1') throw new Error('El modo local solo permite 127.0.0.1.');
  let origin = `http://127.0.0.1:${port}`;
  if (production) {
    const publicOrigin=env.CODOS_PUBLIC_ORIGIN||(env.RENDER==='true'?env.RENDER_EXTERNAL_URL:undefined);
    if (!publicOrigin) throw new Error('Falta CODOS_PUBLIC_ORIGIN para producción.');
    const url = new URL(publicOrigin);
    if (url.protocol !== 'https:' || url.origin !== publicOrigin || url.username || url.password) throw new Error('CODOS_PUBLIC_ORIGIN debe ser un origen HTTPS sin rutas.');
    origin = url.origin;
  }
  const passwordHash = env.CODOS_PASSWORD_HASH;
  if ((production || passwordHash !== undefined) && !passwordHashPattern.test(passwordHash ?? '')) throw new Error('Configura CODOS_PASSWORD_HASH con npm run auth:password.');
  if (production && !env.CODOS_DB) throw new Error('Falta CODOS_DB: usa almacenamiento persistente.');
  const dbPath = resolve(root, env.CODOS_DB ?? 'data/codosbrain.sqlite');
  const location = relative(root, dbPath);
  if (!production && (location.startsWith('..') || isAbsolute(location))) throw new Error('La base local debe permanecer dentro del workspace.');
  return { production, host, port, origin, dbPath, telegramReceiver:env.CODOS_TELEGRAM_RECEIVER!=='false', access: passwordHash ? { passwordHash, secure: production } satisfies AccessConfig : undefined };
}
