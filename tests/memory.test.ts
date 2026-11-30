import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { openStore } from '../server/store.ts';

test('memoria explícita conserva procedencia y fechas, permite corrección y persiste al reabrir', () => {
  mkdirSync(resolve('.test-data'), { recursive: true });
  const filename = join(mkdtempSync(resolve('.test-data/memory-')), 'test.sqlite');
  let store = openStore(filename);
  try {
    assert.deepEqual(store.listMemories(), []);
    assert.throws(() => store.addMemory({ text: '', source: 'Formulario', idempotencyKey: 'm1' }), /texto/i);
    const input = { text: 'Texto sintético', source: 'Formulario de prueba', idempotencyKey: 'm1' };
    const saved = store.addMemory(input);
    assert.deepEqual(store.addMemory(input), saved);
    assert.throws(() => store.addMemory({ ...input, text: 'Otro' }), /clave/i);
    assert.throws(() => store.editMemory('ajeno', { text: 'Cambio', source: 'Prueba', version: 1 }), /encontrada/i);
    const edited = store.editMemory(saved.id, { text: 'Corrección sintética', source: 'Corrección explícita', version: saved.version });
    assert.equal(edited.createdAt, saved.createdAt);
    assert.equal(edited.version, 2);
    assert.ok(edited.updatedAt >= saved.updatedAt);
    assert.throws(() => store.editMemory(saved.id, { text: 'Viejo', source: 'Prueba', version: saved.version }), /cambió/i);
    store.close(); store = openStore(filename);
    assert.deepEqual(store.listMemories(), [edited]);
  } finally { store.close(); }
});
