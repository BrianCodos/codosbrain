import { hashPassword } from './access.ts';

/** A Render secret can hold the password itself; only its hash reaches the app.
 * This convenience mode invalidates existing sessions on each process restart.
 * Supply a precomputed CODOS_PASSWORD_HASH for sessions stable across restarts. */
export async function withAccessHash(env:NodeJS.ProcessEnv):Promise<NodeJS.ProcessEnv> {
  const {CODOS_PASSWORD:password,...runtime}=env;
  if(!runtime.CODOS_PASSWORD_HASH&&password)runtime.CODOS_PASSWORD_HASH=await hashPassword(password);
  return runtime;
}
