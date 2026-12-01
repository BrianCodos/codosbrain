import test from 'node:test';
import assert from 'node:assert/strict';
import { contextual, sections } from '../src/navigation.tsx';
import { demoReminders } from '../src/reminder-demo.ts';
test('navegación separa resumen, chat, configuración y facturas; ejemplos tienen tipos explícitos', () => {
 assert.ok(sections.includes('Configuración' as any));
 assert.ok(!sections.includes('Memoria' as any));
 assert.ok((contextual.Configuración as readonly string[]).includes('Memoria'));
 assert.ok(!sections.includes('Mi cerebro' as any));
 assert.ok(!(contextual.Calendario as readonly string[]).includes('Pago de facturas'));
 assert.ok((contextual.Calendario as readonly string[]).includes('Calendario de pagos'));
 assert.deepEqual(contextual['Mi espacio'], ['Resumen', 'Conversación', 'Información']);
 assert.ok((contextual.Configuración as readonly string[]).includes('Apps conectadas'));
 assert.ok((contextual.Configuración as readonly string[]).includes('Actividad'));
 assert.ok((contextual.Configuración as readonly string[]).includes('Comandos'));
 assert.equal(demoReminders('2026-11').length,12);
 assert.equal(demoReminders('2026-11').filter(e=>e.kind==='bill').length,4);
});


