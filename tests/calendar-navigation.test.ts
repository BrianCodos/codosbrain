import test from 'node:test';
import assert from 'node:assert/strict';
import { contextual } from '../src/navigation.tsx';
test('Calendario agrupa filtros y coloca integración en Configuración',()=>{
 const pages=(contextual as Record<string,readonly string[]>).Calendario;
 assert.ok(pages);
 assert.ok(pages.includes('Configuración'));
 assert.ok(!pages.includes('Google Calendar'));
});
