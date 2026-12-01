import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { Investments } from '../src/investments.tsx';
import { Window } from 'happy-dom';

test('portafolio distingue captura de mercado y ofrece seis intervalos sin inventar rentabilidad', () => {
  const html = renderToStaticMarkup(<Investments positions={[{ id: 'v', createdAt: '', version: 1, symbol: 'VOO', name: 'Vanguard S&P 500 ETF', quantity: '1.23456', totalValueMinor: '12000', currency: 'USD', snapshotDate: '2026-11-26', marketEnabled: true, displayedPnlMinor: '-100', displayedPnlPercent: '-1.00' }]} onManual={() => {}} onEdit={() => {}} />);
  assert.match(html, /120,00/); assert.match(html, /1.23456/);
  assert.match(html, /Valor de referencia/); assert.match(html, /Periodo no indicado/);
  for (const interval of ['1 día', '1 semana', '1 mes', '3 meses', '5 meses', '1 año']) assert.ok(html.includes(`aria-label="${interval}"`));
  assert.doesNotMatch(html, /Rentabilidad total|Ganancia diaria/);
});
test('cambio de intervalo ignora respuestas antiguas y el temporizador actualiza sin escribir posiciones', async () => {
  const window = new Window({ url: 'http://127.0.0.1:3030/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'requestAnimationFrame', 'ResizeObserver']) Object.defineProperty(globalThis, name, { value: (window as any)[name] ?? window, configurable: true, writable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup, waitFor, act } = await import('@testing-library/react');
  let refresh: (() => void) | undefined, interval = 0, quoteCalls = 0, writes = 0, offline = false;
  const originalFetch = globalThis.fetch;
  window.setInterval = ((callback: () => void, ms: number) => { refresh = callback; interval = ms; return 123; }) as any;
  Object.defineProperty(window.document, 'hidden', { value: false });
  let release: (response: Response) => void = () => {};
  const old = new Promise<Response>(resolve => { release = resolve; });
  const series = (price: string, range: string) => ({ symbol: 'VOO', range, price, currency: 'USD', marketAt: '2026-11-25T21:00:00Z', fetchedAt: '2026-11-26T12:00:00Z', points: [{ time: 1795600000000, price: Number(price) }, { time: 1795640400000, price: Number(price) }], session: 'Fuera de sesión regular', exchange: 'PCX', source: 'Prueba', stale: false });
  globalThis.fetch = (async (input, options) => {
    if (offline) throw new Error('Sin conexión');
    if (options?.method) writes++;
    if (String(input).endsWith('/quotes')) { quoteCalls++; return new Response(JSON.stringify({ quotes: [] })); }
    if (String(input).includes('range=1mo')) return old;
    return new Response(JSON.stringify(series('10', '5mo')));
  }) as typeof fetch;
  try {
    const ui = render(<Investments positions={[{ id: 'v', createdAt: '', version: 1, symbol: 'VOO', quantity: '2', totalValueMinor: '2000', currency: 'USD', marketEnabled: true }]} onManual={() => {}} onEdit={() => {}} />);
    const assetRanges=ui.getByRole('group',{name:'Periodo del gráfico'});
    fireEvent.click(assetRanges.querySelector('[aria-label="5 meses"]')!);
    await waitFor(() => assert.ok(ui.container.textContent?.includes('Cotización:')));
    await act(async () => { release(new Response(JSON.stringify(series('999', '1mo')))); await old; });
    assert.equal(assetRanges.querySelector('[aria-label="5 meses"]')!.getAttribute('aria-pressed'), 'true');
    assert.ok(!ui.container.textContent?.includes('999'));
    assert.equal(interval, 300_000);
    await act(async () => { refresh?.(); });
    await waitFor(() => assert.equal(quoteCalls, 2));
    offline = true;
    await act(async () => { refresh?.(); });
    await waitFor(() => assert.ok(ui.container.textContent?.includes('Sin conexión')));
    assert.ok(ui.container.textContent?.includes('observaciones'));
    assert.ok(!ui.container.textContent?.includes('Historial no disponible'));
    assert.equal(writes, 0);
  } finally { cleanup(); globalThis.fetch = originalFetch; await window.happyDOM.close(); }
});

 test('total del portafolio cambia de tono y porcentaje con su rango, sin reutilizar el porcentaje anterior', async()=>{
 const window=new Window({url:'http://127.0.0.1:3030/'});
 for(const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','requestAnimationFrame','ResizeObserver'])Object.defineProperty(globalThis,name,{value:(window as any)[name]??window,configurable:true,writable:true});
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const {render,fireEvent,cleanup,waitFor,act}=await import('@testing-library/react');
 const originalFetch=globalThis.fetch;
 let release:(r:Response)=>void=()=>{};
 const pending=new Promise<Response>(resolve=>release=resolve);
 const data=(range:string,prices:number[])=>({symbol:'VOO',range,currency:'USD',price:'12',points:prices.map((price,i)=>({time:1795600000000+i*86400000,price})),marketAt:'2026-11-30T21:00:00Z',fetchedAt:'2026-11-30T21:00:00Z',exchange:'PCX',session:'Cierre',source:'Fixture',stale:false});
 globalThis.fetch=(async input=>String(input).endsWith('/quotes')?new Response(JSON.stringify({quotes:[]})):String(input).includes('range=1y')?pending:new Response(JSON.stringify(data('1mo',[10,12])))) as typeof fetch;
 try{
 const ui=render(<Investments positions={[{id:'v',createdAt:'',version:1,symbol:'VOO',quantity:'2',totalValueMinor:'2400',currency:'USD',marketEnabled:true}]} onManual={()=>{}} onEdit={()=>{}}/>);
 const metric=()=>ui.getByLabelText('Valor del portafolio');
 await waitFor(()=>assert.equal(metric().getAttribute('data-tone'),'positive'));
 assert.match(metric().textContent!,/\+20%/);
 assert.equal(ui.container.querySelector('.investment-summary-line'),null);
 fireEvent.click(ui.getByRole('group',{name:'Periodo del portafolio'}).querySelector('[aria-label="1 año"]')!);
 await waitFor(()=>assert.equal(metric().getAttribute('data-tone'),'neutral'));
 assert.doesNotMatch(metric().textContent!,/20%/);
 const region=ui.getByRole('region',{name:'Evolución del portafolio'});
 assert.equal((region.querySelector('.ui-chart-frame') as HTMLElement).style.height,'220px');
 assert.ok(region.querySelector('[data-variant="chart"]'));
 assert.ok(region.querySelector('.investment-chart-caption'));
 assert.doesNotMatch(region.textContent!,/Sin suficientes/);
 await act(async()=>{release(new Response(JSON.stringify(data('1y',[20,12]))));await pending;});
 await waitFor(()=>assert.equal(metric().getAttribute('data-tone'),'negative'));
 assert.match(metric().textContent!,/-40%/);
 }finally{cleanup();globalThis.fetch=originalFetch;await window.happyDOM.close();}
 });
