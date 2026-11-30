import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import type { Memory } from '../server/store.ts';

test('memoria: buscar y seleccionar conserva fuente y entrega el registro original al editor', async () => {
  const window = new Window({ url:'http://127.0.0.1:3030/' });
  for (const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator']) Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
  const {render,fireEvent,cleanup,within}=await import('@testing-library/react');
  const {Memories}=await import('../src/memories.tsx');
  const memories=['Leer libros','Revisar proyecto'].map((text,i)=>({id:String(i),text,source:`Fuente ${i}`,createdAt:'2026-12-01',updatedAt:'2026-12-01',version:2,idempotencyKey:String(i)} satisfies Memory));
  let edit:Memory|null=null;
  try {
    const ui=render(<Memories memories={memories} editing={null} setEditing={value=>{edit=value;}} submit={()=>{}} busy={false} page="Todas" />);
    fireEvent.change(ui.getByRole('searchbox',{name:'Buscar en tu memoria'}),{target:{value:'proyecto'}});
    fireEvent.click(ui.getByRole('button',{name:'Ver memoria: Revisar proyecto'}));
    const detail=within(ui.getByRole('complementary',{name:'Detalle de memoria'}));
    assert.ok(detail.getByText('Fuente 1'));
    fireEvent.click(detail.getByRole('button',{name:'Editar memoria'}));
    assert.equal(edit,memories[1]);
    assert.equal(ui.queryByRole('button',{name:'Ver memoria: Leer libros'}),null);
  } finally {cleanup();await window.happyDOM.close();}
});
