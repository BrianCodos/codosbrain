import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { defaultBotParameters, type BotStatus } from '../shared/bot-settings.ts';

test('Bot: formulario conserva cambios fallidos, limpia token guardado y verifica solo configuración persistida', async () => {
  const window=new Window({url:'http://localhost/'});
  for (const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator']) Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
  const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
  const {BotSettings}=await import('../src/bot-settings.tsx');
  let status:BotStatus={...defaultBotParameters,hasToken:false,configured:false,verifiedAt:'',username:'',botId:'',receiving:false};
  let fail=true, writes=0,checks=0;
  const api=async(path:string,body?:any)=>{
    if(path==='/bot/verify'){checks++;status={...status,verifiedAt:'2026-11-30T12:00:00Z',username:'test_bot',botId:'123',version:2,receiverEnabled:true,receiving:true,channelVersion:0,lastPollAt:'2026-11-30T12:00:01Z'};return status;}
    if(path==='/bot/channel'){assert.equal(body.enabled,false);status={...status,receiverEnabled:false,receiving:false,channelVersion:1};return status;}
    if(body){writes++;if(fail)throw new Error('No se guardó');const {token,...fields}=body;status={...status,...fields,hasToken:true,configured:true,version:1};}
    return status;
  };
  try {
    const ui=render(<BotSettings api={api as any}/>);
    await waitFor(()=>assert.equal((ui.getByRole('button',{name:'Guardar configuración'}) as HTMLButtonElement).disabled,false));
    fireEvent.change(ui.getByLabelText('Token de BotFather'),{target:{value:'123456789:'+'A'.repeat(35)}});
    fireEvent.change(ui.getByLabelText('ID de usuario autorizado'),{target:{value:'1234'}});
    fireEvent.change(ui.getByLabelText('ID del chat privado'),{target:{value:'1234'}});
    fireEvent.submit(ui.getByRole('form',{name:'Configurar bot de Telegram'}));
    await waitFor(()=>assert.ok(ui.getByRole('alert')));
    assert.equal(writes,1);
    assert.notEqual((ui.getByLabelText('Token de BotFather') as HTMLInputElement).value,'');
    assert.equal(ui.queryByText('Configuración guardada.'),null);
    fail=false;fireEvent.submit(ui.getByRole('form',{name:'Configurar bot de Telegram'}));
    await waitFor(()=>assert.ok(ui.getByText('Configuración guardada.')));
    assert.equal((ui.getByLabelText('Token de BotFather') as HTMLInputElement).value,'');
    fireEvent.click(ui.getByRole('button',{name:'Verificar token con Telegram'}));
    await waitFor(()=>assert.ok(ui.getByText('@test_bot')));
    assert.equal(checks,1);
    assert.ok(ui.getByText('Activa'));
    fireEvent.click(ui.getByRole('button',{name:'Pausar recepción'}));
    await waitFor(()=>assert.ok(ui.getByText('Pausada')));
    fireEvent.change(ui.getByLabelText('Nombre en CodosBrain'),{target:{value:'Otro'}});
    assert.equal((ui.getByRole('button',{name:'Verificar token con Telegram'}) as HTMLButtonElement).disabled,true);
  } finally {cleanup();await window.happyDOM.close();}
});
