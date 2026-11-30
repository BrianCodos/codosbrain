import test from 'node:test';
import assert from 'node:assert/strict';
import { contextual } from '../src/navigation.tsx';
test('Calendario agrupa filtros y coloca integración en Configuración',()=>{
 const pages=(contextual as Record<string,readonly string[]>).Calendario;
 assert.ok(pages);
 assert.ok(pages.includes('Configuración'));
 assert.ok(!pages.includes('Google Calendar'));
 assert.ok(pages.includes('Calendario de pagos'));
 assert.ok(!(contextual['Mis finanzas'] as readonly string[]).includes('Calendario de pagos'));
});
