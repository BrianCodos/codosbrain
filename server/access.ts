import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { passwordHashPattern } from './runtime.ts';

const duration = 8 * 60 * 60 * 1000;
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const derive = (password: string, salt: string) => new Promise<Buffer>((resolve, reject) => {
  scrypt(password, Buffer.from(salt, 'hex'), 64, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolve(key));
});
export async function hashPassword(password: string) {
  if (password.length < 14 || password.length > 256) throw new Error('Usa una contraseña de entre 14 y 256 caracteres.');
  const salt = randomBytes(16).toString('hex');
  return `scrypt-v1$${salt}$${(await derive(password, salt)).toString('hex')}`;
}
export async function verifyPassword(password: unknown, hash: string) {
  if (typeof password !== 'string' || password.length > 256 || !passwordHashPattern.test(hash)) return false;
  const [, salt, expected] = hash.split('$');
  return timingSafeEqual(await derive(password, salt), Buffer.from(expected, 'hex'));
}
export function accessStore(db: DatabaseSync, now = Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS access_sessions (id TEXT PRIMARY KEY, csrf TEXT NOT NULL, credential TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS access_throttle (id INTEGER PRIMARY KEY CHECK(id=1), attempts INTEGER NOT NULL, resets INTEGER NOT NULL);`);
  return {
    create(credential: string) {
      db.prepare('DELETE FROM access_sessions WHERE expires<=? OR credential<>?').run(now(), digest(credential));
      // Bound session storage even when valid credentials are used repeatedly.
      db.exec('DELETE FROM access_sessions WHERE id IN (SELECT id FROM access_sessions ORDER BY expires DESC LIMIT -1 OFFSET 19)');
      const session = { id: randomBytes(32).toString('hex'), csrf: randomBytes(32).toString('hex'), expires: now() + duration };
      db.prepare('INSERT INTO access_sessions VALUES(?,?,?,?)').run(digest(session.id), session.csrf, digest(credential), session.expires);
      return session;
    },
    read(id: string, credential: string) {
      if (!/^[a-f0-9]{64}$/.test(id)) return undefined;
      return db.prepare('SELECT csrf,expires FROM access_sessions WHERE id=? AND credential=? AND expires>?').get(digest(id), digest(credential), now()) as { csrf: string; expires: number } | undefined;
    },
    revoke(id: string) { db.prepare('DELETE FROM access_sessions WHERE id=?').run(digest(id)); },
    reserveLogin() {
      const time = now();
      // Single statement reservation: concurrent requests share one account-wide budget.
      return !!db.prepare(`INSERT INTO access_throttle VALUES(1,1,?) ON CONFLICT(id) DO UPDATE SET
        attempts=CASE WHEN resets<=? THEN 1 ELSE attempts+1 END,
        resets=CASE WHEN resets<=? THEN excluded.resets ELSE resets END
        WHERE resets<=? OR attempts<10 RETURNING id`).get(time + 15 * 60 * 1000, time, time, time);
    },
  };
}
