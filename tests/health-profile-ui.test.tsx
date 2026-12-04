import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import {HealthInfo} from '../src/health-info.tsx';
import {emptyHealthProfile} from '../shared/health-profile.ts';
test('Info médica permite guardar, conserva borrador al fallar y confirma solo tras persistir',async()=>{
 const win=new Window();for(const key of ['window','document','HTMLElement','Event','MouseEvent','navigator','MutationObserver'])Object.defineProperty(globalThis,key,{value:(win as any)[key],configurable:true});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');let saved=emptyHealthProfile(),fail=true;
 const api=async(_path:string,body?:any)=>{if(body){if(fail)throw new Error('No se pudo guardar');saved={...body,version:1,updatedAt:'2026-12-03T15:00:00Z'};}return saved;};
 try{const ui=render(<HealthInfo api={api as any}/>);await waitFor(()=>assert.ok(ui.getByLabelText('EPS')));
 fireEvent.change(ui.getByLabelText('EPS'),{target:{value:'EPS de prueba'}});fireEvent.change(ui.getByLabelText('Tipo de sangre'),{target:{value:'O+'}});
 fireEvent.submit(ui.getByRole('form',{name:'Información médica'}));await waitFor(()=>assert.ok(ui.getByRole('alert')));assert.equal(saved.version,0);assert.equal((ui.getByLabelText('EPS') as HTMLInputElement).value,'EPS de prueba');assert.equal(ui.queryByText('Información médica guardada.'),null);
 fail=false;fireEvent.submit(ui.getByRole('form',{name:'Información médica'}));await waitFor(()=>assert.ok(ui.getByText('Información médica guardada.')));assert.equal(saved.eps,'EPS de prueba');assert.equal(saved.bloodType,'O+');
 }finally{cleanup();await win.happyDOM.close();}
});
