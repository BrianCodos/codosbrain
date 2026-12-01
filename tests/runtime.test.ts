import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { runtimeConfig } from '../server/runtime.ts';

test('local defaults stay on loopback; production fails closed before opening storage', () => {
  const root = resolve('.test-data/runtime');
  assert.equal(runtimeConfig({}, root).host, '127.0.0.1');
  assert.equal(runtimeConfig({}, root).telegramReceiver,true);
  assert.equal(runtimeConfig({CODOS_TELEGRAM_RECEIVER:'false'},root).telegramReceiver,false);
  assert.throws(() => runtimeConfig({ HOST: '0.0.0.0' }, root), /127/);
  assert.throws(() => runtimeConfig({ NODE_ENV: 'production' }, root), /CODOS_PUBLIC_ORIGIN/);
  assert.throws(() => runtimeConfig({ NODE_ENV: 'production', CODOS_PUBLIC_ORIGIN: 'http://brain.example.com' }, root), /HTTPS/);
  assert.throws(() => runtimeConfig({ NODE_ENV: 'production', CODOS_PUBLIC_ORIGIN: 'https://brain.example.com' }, root), /CODOS_PASSWORD_HASH/);
  assert.throws(() => runtimeConfig({ CODOS_PASSWORD_HASH: 'plain-password' }, root), /CODOS_PASSWORD_HASH/);
  const hash = 'scrypt-v1$'+'a'.repeat(32)+'$'+'b'.repeat(128);
  const production = { NODE_ENV:'production',CODOS_PUBLIC_ORIGIN:'https://brain.example.com',CODOS_PASSWORD_HASH:hash };
  assert.throws(() => runtimeConfig(production,root), /CODOS_DB/);
  assert.throws(() => runtimeConfig({...production,CODOS_PUBLIC_ORIGIN:'https://brain.example.com/path'},root), /HTTPS/);
  const config = runtimeConfig({...production,CODOS_DB:resolve('.test-data/persistent/app.sqlite'),HOST:'0.0.0.0'},root);
  assert.equal(config.access?.secure,true);assert.equal(config.host,'0.0.0.0');
  assert.equal(runtimeConfig({CODOS_PASSWORD_HASH:hash},root).access?.secure,false);
});

test('Render uses its HTTPS public URL but still requires an explicit private login',()=>{
 const env={NODE_ENV:'production',RENDER:'true',RENDER_EXTERNAL_URL:'https://codos-test.onrender.com',CODOS_DB:resolve('.test-data/render/app.sqlite'),CODOS_PASSWORD_HASH:'scrypt-v1$'+'a'.repeat(32)+'$'+'b'.repeat(128)};
 assert.equal(runtimeConfig(env,resolve('.')).origin,env.RENDER_EXTERNAL_URL);
 assert.equal(runtimeConfig({...env,CODOS_PUBLIC_ORIGIN:'https://brain.example.com'},resolve('.')).origin,'https://brain.example.com');
 assert.throws(()=>runtimeConfig({...env,CODOS_PASSWORD_HASH:''},resolve('.')),/CODOS_PASSWORD_HASH/);
 assert.throws(()=>runtimeConfig({...env,RENDER_EXTERNAL_URL:'http://unsafe.example'},resolve('.')),/HTTPS/);
});
