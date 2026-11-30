import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { openStore } from '../server/store.ts';

test('recordatorios propios: persisten, reintentos no duplican y ediciones detectan conflictos', () => {
  const filename = join(mkdtempSync('.test-data/reminders-'), 'test.sqlite');
  let store = openStore(filename);
  const input = { title: 'Evento sintético', notes: 'Solo pruebas', location: '', start: '2026-11-26T09:00:00-05:00', end: '2026-11-26T10:00:00-05:00', allDay: false, idempotencyKey: 'r1' };
  try {
    const saved = store.reminders.create(input);
    assert.equal(store.reminders.create(input).id, saved.id);
    assert.throws(() => store.reminders.create({ ...input, title: 'Otro' }), /Clave/);
    assert.throws(() => store.reminders.create({ ...input, end: input.start, idempotencyKey: 'invalid' }), /fin/);
    assert.throws(() => store.reminders.create({ ...input, start: '2026-02-30T09:00:00-05:00' }), /Fecha/);
    assert.throws(() => store.reminders.create({ ...input, allDay: 'false' as any }), /día/);
    const edited = store.reminders.edit(saved.id, { ...input, title: 'Corregido', version: 1, archived: false });
    assert.equal(edited.version, 2);
    assert.throws(() => store.reminders.edit(saved.id, { ...input, version: 1, archived: true }), /cambió/);
    assert.throws(() => store.reminders.edit('ajeno', { ...input, version: 1, archived: true }), /encontrado/);
    store.close(); store = openStore(filename);
    assert.equal(store.reminders.list()[0].title, 'Corregido');
    store.reminders.edit(saved.id, { ...input, version: 2, archived: true });
    assert.equal(store.reminders.list()[0].archived, true);
    const day = store.reminders.create({ ...input, allDay: true, start: '2026-11-30', end: '2026-12-02', idempotencyKey: 'day' });
    assert.equal(day.end, '2026-12-02');
    assert.throws(() => store.reminders.create({ ...input, allDay: true, start: '2026-02-30', end: '2026-03-02', idempotencyKey: 'bad-day' }), /Fecha/);
    assert.equal(store.reminders.list().length, 2);
  } finally { store.close(); }
});

test('tipos de evento: persisten, se pueden cambiar y rechazan valores desconocidos', () => {
  const store = openStore(':memory:');
  const input = { title: 'Cita de prueba', notes: '', location: '', start: '2026-11-26', end: '2026-11-27', allDay: true, idempotencyKey: 'typed', kind: 'medical' as const };
  try {
    const saved = store.reminders.create(input);
    assert.equal(saved.kind, 'medical');
    assert.equal(store.reminders.create(input).id, saved.id);
    assert.throws(() => store.reminders.create({ ...input, kind: 'bill' }), /Clave/);
    assert.equal(store.reminders.edit(saved.id, { ...input, kind: 'bill', version: 1, archived: false }).kind, 'bill');
    assert.equal(store.reminders.list()[0].kind, 'bill');
    assert.throws(() => store.reminders.create({ ...input, kind: 'inventado' as any }), /Tipo/);
    const { kind: _, ...legacy } = input;
    assert.equal(store.reminders.create({ ...legacy, idempotencyKey: 'legacy' }).kind, 'event');
    assert.equal(store.reminders.edit(saved.id, { ...legacy, version: 2, archived: true }).kind, 'bill');
  } finally { store.close(); }
});
