import test from 'node:test';
import assert from 'node:assert/strict';
import { TelegramSettings } from '../server/telegram-settings.ts';
import { openStore } from '../server/store.ts';

const secret = '123456789:' + 'A'.repeat(35);
const input = {name:'CodosBrain',token:secret,chatId:'12345',userId:'12345',timeZone:'America/Bogota',version:0};
test('bot: configuración privada validada y verificación sin mensajes ni filtración del token', async () => {
  const store = openStore(':memory:');
  const calls: string[] = [];
  const service = new TelegramSettings(store.connectors.telegram, async (url, options) => {
    calls.push(String(url));
    assert.equal(options?.redirect,'error');
    return new Response(JSON.stringify({ok:true,result:{id:123456789,is_bot:true,username:'codos_test_bot',first_name:'Codos'}}));
  });
  try {
    assert.equal(service.status().hasToken,false);
    const saved = service.configure(input);
    assert.equal(saved.configured,true);
    assert.equal(saved.verifiedAt,'');
    assert.equal(JSON.stringify(saved).includes(secret),false);
    const verified = await service.verify();
    assert.equal(verified.username,'codos_test_bot');
    assert.equal(calls.length,1);
    assert.ok(calls[0].endsWith('/getMe'));
    assert.equal(verified.receiving,false);
    assert.equal(service.configure({...input,token:'',version:verified.version}).hasToken,true);
    assert.throws(()=>service.configure({...input,version:0}),/cambió/);
    assert.throws(()=>service.configure({...input,chatId:'-123',version:service.status().version}),/privado/);
    assert.throws(()=>service.configure({...input,timeZone:'bad/timezone',version:service.status().version}),/Zona/);
    assert.equal(service.configure({...input,token:'987654321:'+'B'.repeat(35),version:service.status().version}).verifiedAt,'');
  } finally {store.close();}
});

test('bot: errores de red no revelan credenciales y una verificación antigua no sobrescribe cambios', async () => {
  const store = openStore(':memory:');
  let complete!: (value:Response) => void;
  const service = new TelegramSettings(store.connectors.telegram, async () => new Promise(resolve=>{complete=resolve;}));
  try {
    service.configure(input);
    const pending = service.verify();
    service.configure({...input,name:'Nuevo nombre',version:1});
    complete(new Response(JSON.stringify({ok:true,result:{id:1,is_bot:true,username:'test_bot'}})));
    await assert.rejects(pending,/cambió/);
    assert.equal(service.status().name,'Nuevo nombre');
    const failed = new TelegramSettings(store.connectors.telegram, async()=>{throw new Error(secret);});
    await assert.rejects(failed.verify(),error=> !String(error).includes(secret) && /Telegram/.test(String(error)));
  } finally {store.close();}
});
