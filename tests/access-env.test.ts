import test from 'node:test';
import assert from 'node:assert/strict';
import { withAccessHash } from '../server/access-env.ts';
import { verifyPassword } from '../server/access.ts';

test('Render password is hashed before runtime config and is not returned as plaintext',async()=>{
 const env=await withAccessHash({CODOS_PASSWORD:'synthetic-cloud-password'});
 assert.equal(env.CODOS_PASSWORD,undefined);
 assert.ok(await verifyPassword('synthetic-cloud-password',env.CODOS_PASSWORD_HASH!));
 await assert.rejects(withAccessHash({CODOS_PASSWORD:'short'}),/14/);
});

test('existing password hash remains stable when supplied; missing password remains locked',async()=>{
 const env=await withAccessHash({CODOS_PASSWORD_HASH:'existing-hash',CODOS_PASSWORD:'unused'});
 assert.equal(env.CODOS_PASSWORD_HASH,'existing-hash');
 assert.equal(env.CODOS_PASSWORD,undefined);
 assert.equal((await withAccessHash({})).CODOS_PASSWORD_HASH,undefined);
});
