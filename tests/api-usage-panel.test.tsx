import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { geminiPricing, priceUsage, type ApiUsageSummary } from '../shared/api-usage.ts';

test('API panel loads without a false zero, updates after chat and preserves last figures on failure', async () => {
  const window = new Window({url: 'http://localhost/'});
  for (const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator']) Object.defineProperty(globalThis,name,{value:(window as any)[name],configurable:true});
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const {render, act, fireEvent, cleanup} = await import('@testing-library/react');
  const {ApiUsagePanel} = await import('../src/api-usage-panel.tsx');
  const summary: ApiUsageSummary = {model: geminiPricing.model, day:'2026-12-01', month:'2026-12', timeZone:'America/Bogota',updatedAt:'2026-12-01T18:00:00Z',dailyLimit:100,pricing:geminiPricing,
    today:priceUsage({attempts:2,inputTokens:1000,outputTokens:100}),monthToDate:priceUsage({attempts:2,inputTokens:1000,outputTokens:100})};
  let resolve: (data:ApiUsageSummary)=>void = ()=>{}, fail = false;
  const api = <T,>() => fail ? Promise.reject(new Error('offline')) : new Promise<T>(done => {resolve = data=>done(data as T);});
  try {
    const ui=render(<ApiUsagePanel refreshKey={0} api={api}/>);
    assert.ok(ui.getByRole('status',{name:'Cargando consumo de API'}));
    assert.doesNotMatch(ui.container.textContent!,/US\$/);
    await act(async()=>resolve(summary));
    assert.match(ui.container.textContent!,/0,0004/);
    assert.equal(ui.getByRole('progressbar',{name:'Llamadas de hoy'}).getAttribute('value'),'2');
    fail=true;
    ui.rerender(<ApiUsagePanel refreshKey={1} api={api}/>);
    await act(async()=>{});
    assert.match(ui.container.textContent!,/Sin actualizar/);
    assert.match(ui.container.textContent!,/0,0004/);
    fail=false;
    fireEvent.click(ui.getByRole('button',{name:'Actualizar consumo'}));
    await act(async()=>resolve({...summary,today:priceUsage({attempts:3,inputTokens:2000,outputTokens:200})}));
    assert.equal(ui.getByRole('progressbar',{name:'Llamadas de hoy'}).getAttribute('value'),'3');
    assert.doesNotMatch(ui.container.textContent!,/Sin actualizar/);
  } finally {cleanup();await window.happyDOM.close();}
});
