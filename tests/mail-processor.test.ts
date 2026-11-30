import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';
import { Gemini } from '../server/gemini.ts';
import { MailProcessor } from '../server/mail-processor.ts';

const mail = { account: 'test@example.test', id: 'abc123', threadId: 'abc', subject: 'Confirmación', from: 'test@example.test', receivedAt: '2026-11-30T10:00:00Z', text: 'Tu pedido 123 está en camino.', attachments: false, truncated: false };
const result = { disposition: 'save', reason: 'Pedido confirmado', items: [{ kind: 'order', title: 'Pedido 123', summary: 'Pedido en camino.', evidence: 'Tu pedido 123 está en camino.', date: '', amount: '', currency: '', reference: '123' }] };

test('Gemini: solicitud estructurada sin herramientas, no filtra clave ni errores remotos', async () => {
  let request: any;
  const ai = new Gemini(async (url, init) => {
    assert.ok(!String(url).includes('private-key'));
    assert.equal((init?.headers as any)['x-goog-api-key'], 'private-key');
    request = JSON.parse(String(init?.body));
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(result) }] } }], usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 } });
  });
  const parsed = await ai.analyze(mail, 'private-key');
  assert.deepEqual(parsed.result, result); assert.equal(request.tools, undefined);
  assert.equal(request.generationConfig.responseMimeType, 'application/json');
  assert.ok(!JSON.stringify(request.contents).includes('apiKey'));
  const failing = new Gemini(async () => new Response('sensitive-upstream', { status: 429 }));
  await assert.rejects(failing.analyze(mail, 'private-key'), error => !String(error).includes('sensitive-upstream'));
});

test('worker: activación explícita, límite diario persistido, reintentos idempotentes y pausa durante análisis', async () => {
  const store = openStore(':memory:'); let analyses = 0;
  const gmail = { status: () => ({ configured: true, connected: true }), profile: async () => ({ emailAddress: mail.account, historyId: '10' }), changes: async () => ({ account: mail.account, cursor: '11', messages: [mail] }) };
  const ai = { analyze: async () => { analyses++; return { result, inputTokens: 100, outputTokens: 50 }; } };
  const worker = new MailProcessor(store, gmail, ai);
  try {
    await worker.run(); assert.equal(analyses, 0);
    store.connectors.configure({ apiKey: 'synthetic', paidProject: true, dailyLimit: 1 }); store.connectors.enable(true);
    await worker.run(); // baseline: no historical import
    await worker.run(); await worker.run();
    assert.equal(analyses, 1); assert.equal(store.listMemories().length, 1);
    assert.equal(worker.status().usage.attempts, 1);
    assert.equal(worker.status().usage.inputTokens, 100);
    store.connectors.enable(false); await worker.run(); assert.equal(analyses, 1);
    assert.ok(!JSON.stringify(worker.status()).includes('synthetic'));
  } finally { store.close(); }
});

test('worker: pausa en vuelo guarda el análisis para retomarlo sin otra llamada de pago', async () => {
  const store = openStore(':memory:'); let finish!: (value: any) => void; let started!: () => void; let calls = 0;
  const began = new Promise<void>(resolve => { started = resolve; });
  const gmail = { status: () => ({ configured: true, connected: true }), profile: async () => ({ emailAddress: mail.account, historyId: '10' }), changes: async () => ({ account: mail.account, cursor: '11', messages: [mail] }) };
  const worker = new MailProcessor(store, gmail, { analyze: async () => { calls++; started(); return new Promise(resolve => { finish = resolve; }); } });
  try {
    store.connectors.configure({ apiKey: 'test', paidProject: true, dailyLimit: 1 }); store.connectors.enable(true);
    store.connectors.saveSync(mail.account, { cursor: '10', lastSync: mail.receivedAt });
    const running = worker.run(); await began;
    worker.invalidate(); store.connectors.enable(false);
    finish({ result, inputTokens: 10, outputTokens: 5 }); await running;
    assert.equal(store.listMemories().length, 0);
    store.connectors.enable(true); await worker.run();
    assert.equal(store.listMemories().length, 1); assert.equal(calls, 1);
  } finally { store.close(); }
});
