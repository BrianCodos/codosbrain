import test from 'node:test';import assert from 'node:assert/strict';import {Window} from 'happy-dom';
import {ClinicalHistoryView} from '../src/clinical-history.tsx';
test('historia clínica exige consentimiento y muestra citas con su original sin mezclar personas',async()=>{
 const win=new Window();for(const key of ['window','document','HTMLElement','Event','MouseEvent','navigator','MutationObserver'])Object.defineProperty(globalThis,key,{value:(win as any)[key],configurable:true});(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');const calls:any[]=[];
 const source={id:'source1',fileId:'file1',name:'consulta.txt',mimeType:'text/plain',text:'Sin alergias conocidas.',date:'2026-12-01',authorized:true,createdAt:'2026-12-03'};
 const api=async(path:string,body?:any)=>{calls.push([path,body]);return {sources:[source],summary:path.endsWith('/summary')?{items:[{section:'Alergias',sourceId:'source1',quote:source.text}],sourceIds:['source1'],createdAt:'2026-12-03'}:null};};
 try{const ui=render(<ClinicalHistoryView subject="child:one" name="Perfil de prueba" api={api as any}/>);await waitFor(()=>assert.ok(ui.getByText('consulta.txt')));
 fireEvent.click(ui.getByRole('button',{name:'Resumen de CodosBrain'}));assert.equal((ui.getByRole('button',{name:'Generar resumen'}) as HTMLButtonElement).disabled,true);
 fireEvent.click(ui.getByLabelText(/Autorizo enviar/));fireEvent.click(ui.getByRole('button',{name:'Generar resumen'}));await waitFor(()=>assert.ok(ui.getByText(source.text)));
 assert.deepEqual(calls.at(-1),['/clinical/summary',{subject:'child:one',consent:true}]);assert.ok(ui.getByRole('link',{name:/consulta.txt/}).getAttribute('href')?.includes('file1'));
 }finally{cleanup();await win.happyDOM.close();}
});
