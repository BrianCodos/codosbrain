import test from 'node:test';
import assert from 'node:assert/strict';
import {Window} from 'happy-dom';
import {Subscriptions} from '../src/subscriptions.tsx';
test('factura: formulario explícito y confirmación de pago con versión',async()=>{
 const win=new Window();for(const k of ['window','document','HTMLElement','FormData','Event','MouseEvent','MutationObserver','navigator'])Object.defineProperty(globalThis,k,{value:(win as any)[k],configurable:true});
 const {render,fireEvent,cleanup,act}=await import('@testing-library/react');let saved:any;const save=async(operation:string,body:any)=>{saved={operation,body};};
 try{const ui=render(<Subscriptions rows={[]} page="Activas" save={save} refresh={async()=>{}}/>);
 fireEvent.click(ui.getByRole('button',{name:'Nueva suscripción'}));fireEvent.click(ui.getByRole('button',{name:'Nueva factura'}));
 assert.equal((ui.getByLabelText('Tipo') as HTMLSelectElement).value,'bill');assert.equal((ui.getByLabelText('Frecuencia') as HTMLSelectElement).value,'once');
 fireEvent.change(ui.getByLabelText('Servicio'),{target:{value:'Energía'}});fireEvent.change(ui.getByLabelText('Precio por cobro'),{target:{value:'100.50'}});fireEvent.change(ui.getByLabelText('Próximo vencimiento'),{target:{value:'2026-12-04'}});
 await act(async()=>{fireEvent.submit(ui.getByRole('form',{name:'Nueva factura'}));});assert.equal(saved.body.recordType,'bill');
 ui.rerender(<Subscriptions rows={[{...saved.body,id:'one',version:2,createdAt:'',amountMinor:'10050'}]} page="Facturas" save={save} refresh={async()=>{}}/>);
 fireEvent.click(ui.getByRole('button',{name:'Registrar pago de Energía'}));assert.equal(saved.operation,'subscriptions');
 await act(async()=>{fireEvent.click(ui.getByRole('button',{name:'Confirmar pago registrado'}));});assert.deepEqual(saved,{operation:'subscription-paid',body:{id:'one',version:2}});
 }finally{cleanup();await win.happyDOM.close();}
});
