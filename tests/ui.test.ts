import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { App } from '../src/App.tsx';

test('la interfaz conserva navegación accesible y omite avisos de IA y datos ficticios', () => {
  const html = renderToStaticMarkup(createElement(App));
  for (const label of ['Mi espacio', 'Mis finanzas', 'Documentos', 'Configuración', 'Cargando tu espacio']) assert.ok(html.includes(label), label);
  assert.doesNotMatch(html, /sin IA|fictici|Demo ·/i);
  assert.match(html, /aria-current="page"/);
  assert.match(html, /aria-label="Navegación principal"/);
  assert.ok(!html.includes('https://'));
});

test('la UI permite saltar al contenido, identifica la ruta y no presenta ceros antes de cargar', () => {
  const html = renderToStaticMarkup(createElement(App));
  assert.match(html, /href="#contenido"[^>]*>Saltar al contenido/);
  assert.match(html, /<main id="contenido"[^>]*tabindex="-1">/);
  assert.match(html, /aria-label="Ruta de navegación"/);
  assert.match(html, /aria-current="page"><a [^>]*>Resumen<\/a>/);
  assert.ok(!html.includes('0 gastos registrados'));
  assert.ok(!html.includes('0 memorias explícitas'));
});

test('ruta en la barra contextual y búsqueda junto a controles globales', () => {
  const html = renderToStaticMarkup(createElement(App));
  const header = html.match(/<header class="app-header">([\s\S]*?)<\/header>/)?.[1] ?? '';
  assert.doesNotMatch(header,/Servidor local|shell-status/);
  assert.doesNotMatch(header, /Ruta de navegación/);
  assert.match(html, /class="section-context-bar"[\s\S]*aria-label="Ruta de navegación"/);
  assert.ok(!html.includes('class="page-heading"'));
  assert.ok(!html.includes('class="development"'));
  assert.match(html, /data-variant="page" role="status"/);
});

