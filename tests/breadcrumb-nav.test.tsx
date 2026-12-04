import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { BreadcrumbNav } from '../src/breadcrumb-nav.tsx';
test('ruta global ofrece enlaces y regreso por historial desde detalle', () => {
 const html = renderToStaticMarkup(<BreadcrumbNav section="Mis finanzas" page="Presupuestos" detail="Diciembre" busy={false} onNavigate={() => {}} onBack={() => {}} />);
 assert.match(html, /Volver a la página anterior/);
 assert.equal((html.match(/<a /g) ?? []).length, 3);
 assert.match(html, /aria-current="page">Diciembre/);
});
