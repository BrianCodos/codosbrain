import test from 'node:test';
import assert from 'node:assert/strict';
import { deploymentSecrets, environmentAuth } from '../server/deployment-env.ts';
import { openStore } from '../server/store.ts';
import { mkdtempSync, existsSync } from 'node:fs';
import { join } from 'node:path';

test('environment credentials configure providers without enabling processing or exposing keys', () => {
  const secrets = deploymentSecrets({GEMINI_API_KEY:'synthetic-gemini',GEMINI_PAID_PROJECT:'true',GOOGLE_CLIENT_ID:'example.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'synthetic-google',TELEGRAM_BOT_TOKEN:'123456:'+ 'a'.repeat(35)});
  const store = openStore(':memory:', secrets);
  try {
    assert.equal(store.connectors.config().apiKey,'synthetic-gemini');
    assert.equal(store.connectors.config().enabled,false);
    assert.equal(store.agent.config().enabled,false);
    assert.equal(store.connectors.auth.load()?.clientId,'example.apps.googleusercontent.com');
    assert.equal(store.calendarAuth.load()?.clientId,'example.apps.googleusercontent.com');
    assert.equal(store.connectors.telegram.load()?.token,'123456:'+ 'a'.repeat(35));
    assert.equal(store.connectors.config().paidProject,true);
    assert.equal(deploymentSecrets({GEMINI_PAID_PROJECT:'false'}).paidProject,false);
    assert.throws(()=>deploymentSecrets({GOOGLE_CLIENT_ID:'incomplete'}),/GOOGLE_CLIENT/);
    assert.throws(()=>deploymentSecrets({CODOS_CONNECTORS_KEY:'invalid'}),/CODOS_CONNECTORS_KEY/);
  } finally {store.close();}
});

test('encrypted cloud tokens survive reopening with the environment key and reject another key',()=>{
 const filename=join(mkdtempSync('.test-data/cloud-secrets-'),'app.sqlite');
 const secrets=deploymentSecrets({CODOS_CONNECTORS_KEY:Buffer.alloc(32,7).toString('base64'),GOOGLE_CLIENT_ID:'test.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'synthetic'});
 let store=openStore(filename,secrets);
 store.calendarAuth.save({...secrets.google!,refreshToken:'synthetic-refresh'});
 store.close();
 assert.equal(existsSync(filename+'.connectors-key'),false);
 store=openStore(filename,secrets);
 assert.equal(store.calendarAuth.load()?.refreshToken,'synthetic-refresh');
 store.close();
 store=openStore(filename,{...secrets,encryptionKey:Buffer.alloc(32,8)});
 assert.throws(()=>store.calendarAuth.load(),/configuración de conexiones/);
 store.close();
});

test('environment OAuth rotation discards tokens from another client and does not persist the secret', () => {
  let saved:any = {clientId:'old.apps.googleusercontent.com',clientSecret:'old',refreshToken:'old-token'};
  const current={clientId:'new.apps.googleusercontent.com',clientSecret:'new-secret'};
  const auth=environmentAuth({load:()=>saved,save:value=>{saved=value;}},current);
  assert.equal(auth.load()?.refreshToken,undefined);
  auth.save({...current,refreshToken:'new-token'});
  assert.equal(saved.clientSecret,'');
  assert.equal(auth.load()?.refreshToken,'new-token');
  assert.equal(auth.load()?.clientSecret,'new-secret');
  assert.throws(()=>auth.save({clientId:'other',clientSecret:'other'}),/entorno/);
});
