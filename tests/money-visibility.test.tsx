import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('dinero: cada tarjeta oculta su importe y recuerda la preferencia sin exponerlo en el DOM', async () => {
  const window = new Window({ url: 'http://localhost/' });
  for (const name of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator','localStorage']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, cleanup } = await import('@testing-library/react');
  const { MoneyMetric } = await import('../src/money-metric.tsx');
  try {
    const ui = render(<><MoneyMetric preferenceKey="balance" label="Saldo" value="$ 543.210" /><MoneyMetric preferenceKey="debt" label="Deuda" value="$ 123.456" /></>);
    fireEvent.click(ui.getByRole('button', { name: 'Ocultar Saldo' }));
    assert.equal(ui.container.innerHTML.includes('543.210'), false);
    assert.ok(ui.getByText('$ 123.456'));
    ui.unmount();
    const again = render(<MoneyMetric preferenceKey="balance" label="Saldo" value="$ 543.210" />);
    assert.equal(again.container.innerHTML.includes('543.210'), false);
    fireEvent.click(again.getByRole('button', { name: 'Mostrar Saldo' }));
    assert.ok(again.getByText('$ 543.210'));
  } finally { cleanup(); await window.happyDOM.close(); }
});
