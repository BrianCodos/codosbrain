import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { Chat } from '../src/chat.tsx';

test('historial: omite avisos antiguos del sistema sin cambiar mensajes almacenados', () => {
  const entries = [
    { id: 'a', idempotencyKey: 'a', text: '/ayuda', reply: 'Chat local sin IA conversacional. /gastos: total registrado;', createdAt: '2026-11-30T12:00:00Z' },
    { id: 'b', idempotencyKey: 'b', text: 'hola', reply: 'Modo local sin IA: no interpreto lenguaje natural ni registro datos desde el chat. Usa /ayuda para consultar comandos o el formulario de Finanzas o Memoria para guardar datos.', createdAt: '2026-11-30T12:00:01Z' },
  ];
  const original = JSON.stringify(entries);
  const html = renderToStaticMarkup(<Chat entries={entries} draft="" onDraft={() => {}} onSend={() => {}} busy={false} />);
  assert.equal(/sin IA|no interpreto lenguaje natural/.test(html), false);
  assert.match(html, /\/gastos: total registrado/);
  assert.match(html, /Usa \/ayuda para consultar comandos/);
  assert.equal(JSON.stringify(entries), original);
});
