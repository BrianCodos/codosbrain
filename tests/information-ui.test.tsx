import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('conexiones: configura sin activar, informa datos enviados y conserva formulario ante fallo', async () => {
  const window = new Window({ url: 'http://127.0.0.1:3030/' });
  for (const name of ['window', 'document', 'HTMLElement', 'Event', 'MouseEvent', 'MutationObserver', 'navigator', 'FormData']) Object.defineProperty(globalThis, name, { value: (window as any)[name], configurable: true });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { render, fireEvent, waitFor, cleanup, act } = await import('@testing-library/react');
  const { Connections } = await import('../src/connections.tsx');
  const status = { gmail: { configured: false, connected: false }, configured: false, enabled: false, running: false, dailyLimit: 100, model: 'gemini-3.1-flash-lite', lastRun: '', error: '', usage: { attempts: 0, inputTokens: 0, outputTokens: 0 }, queued: 0, saved: 0, review: 0 };
  const calls: string[] = [];
  const api = async (path: string, body?: any): Promise<any> => { calls.push(path); if (body) throw new Error('Fallo de guardado'); return status; };
  try {
    const ui = render(<Connections api={api} />);
    await waitFor(() => assert.ok(ui.getByText('Gmail sin conectar')));
    assert.ok(ui.getByText(/asunto, remitente y contenido/i));
    fireEvent.change(ui.getByLabelText('Clave de Gemini'), { target: { value: 'synthetic-private-key' } });
    fireEvent.click(ui.getByLabelText(/proyecto de pago/i));
    await act(async () => fireEvent.submit(ui.getByRole('form', { name: 'Configurar Gemini' })));
    assert.match(ui.getByRole('alert').textContent ?? '', /Fallo de guardado/);
    assert.equal((ui.getByLabelText('Clave de Gemini') as HTMLInputElement).value, 'synthetic-private-key');
    assert.ok(!calls.includes('/connections/enable'));
  } finally { cleanup(); window.happyDOM.abort(); }
});
