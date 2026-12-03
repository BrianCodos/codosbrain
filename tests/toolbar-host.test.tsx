import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import * as toolbar from '../src/page-toolbar.tsx';

test('la cabecera contiene las herramientas de la vista activa y conserva su estado', async () => {
  const window = new Window();
  for (const key of ['window','document','HTMLElement','MutationObserver','navigator']) Object.defineProperty(globalThis,key,{value:(window as any)[key],configurable:true});
  const {render,fireEvent,cleanup,within}=await import('@testing-library/react');
  const {SectionTools, PageToolbar}=toolbar;
  assert.ok(SectionTools);
  function View({notes}:{notes:boolean}) {
    return <SectionTools breadcrumb={<span>Ruta</span>}>
      <div hidden={!notes}><PageToolbar label="Notas"><input aria-label="Buscar notas"/></PageToolbar></div>
      <div hidden={notes}><PageToolbar label="Calendario"><button>Nueva cita</button></PageToolbar></div>
    </SectionTools>;
  }
  try {
    const ui=render(<View notes/>);
    const bar=within(ui.getByText('Ruta').parentElement!);
    fireEvent.change(bar.getByLabelText('Buscar notas'),{target:{value:'idea'}});
    ui.rerender(<View notes={false}/>);
    await bar.findByText('Nueva cita');
    assert.equal(bar.queryByLabelText('Buscar notas'),null);
  } finally {cleanup();await window.happyDOM.close();}
});
