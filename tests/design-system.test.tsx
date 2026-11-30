import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { Input } from '../src/monymi/components/ui/Input.tsx';
import { Select } from '../src/monymi/components/ui/Select.tsx';
import { StatCard } from '../src/monymi/components/ui/StatCard.tsx';
import { PageHeader } from '../src/monymi/components/ui/PageHeader.tsx';
import { eventTime } from '../src/reminder-dates.ts';
import type { Reminder } from '../server/reminders.ts';
import { Button } from '../src/monymi/components/ui/Button.tsx';
import { InlineEditableCurrency } from '../src/monymi/components/ui/InlineEditableCurrency.tsx';
import { contrastText } from '../src/monymi/utils/color.ts';
import * as UI from '../src/ui.tsx';

test('composición compartida: métrica accesible y detalle identificado sin títulos de página adicionales', () => {
  assert.equal(typeof UI.MetricCard, 'function');
  assert.equal(typeof UI.WorkspaceSplit, 'function');
  const html = renderToStaticMarkup(<UI.WorkspaceSplit label="Detalle de memoria" detail={<p>Fuente original</p>}><UI.MetricCard label="Disponible" value="100 COP" /></UI.WorkspaceSplit>);
  assert.match(html, /<aside[^>]*aria-label="Detalle de memoria"/);
  assert.match(html, /<dt[^>]*>Disponible/);
  assert.match(html, /<dd[^>]*>100 COP/);
  assert.doesNotMatch(html, /<h1/);
});

test('etiquetas personalizadas: texto oscuro sobre pastel y claro sobre fondos oscuros', () => {
  assert.equal(contrastText('#898be6'), '#000000');
  assert.equal(contrastText('#83d4bc'), '#000000');
  assert.equal(contrastText('#101310'), '#ffffff');
});

test('importe editable ofrece un control con nombre y acceso por teclado', () => {
  const html = renderToStaticMarkup(<InlineEditableCurrency value={100} onSave={() => {}} />);
  assert.match(html, /role="button"/);
  assert.match(html, /tabindex="0"/);
  assert.match(html, /aria-label="Editar importe"/);
});

test('acción ocupada conserva su nombre, anuncia carga y bloquea doble envío', () => {
  const html = renderToStaticMarkup(<Button isLoading type="submit">Guardar cambios</Button>);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /disabled=""/);
  assert.match(html, /Guardar cambios/);
  assert.match(html, /type="submit"/);
});

test('campos financieros: el error se asocia al control y conserva la ayuda existente', () => {
  for (const Control of [Input, Select]) {
    const html = renderToStaticMarkup(<Control id="amount" label="Importe" error="Revisa el importe" aria-describedby="hint" />);
    assert.match(html, /aria-invalid="true"/);
    assert.match(html, /aria-describedby="hint amount-error"/);
    assert.match(html, /id="amount-error"/);
    assert.match(html, /for="amount"/);
  }
});

test('jerarquía financiera: métricas y cabeceras internas no crean títulos de página adicionales', () => {
  const html = renderToStaticMarkup(<><StatCard label="Disponible" value="100 COP" icon={null} /><PageHeader title="Cuentas" /></>);
  assert.doesNotMatch(html, /<h1/);
  assert.match(html, /Herramientas de Cuentas/);
  assert.match(html, /100 COP/);
});

test('agenda compacta: una fecha por día, conserva fechas distintas y fin exclusivo', () => {
  const event = { allDay: false, start: '2026-11-05T14:00:00Z', end: '2026-11-05T15:00:00Z' } as Reminder;
  assert.equal((eventTime(event).match(/2026/g) ?? []).length, 1);
  assert.match(eventTime(event), /09:00.*10:00/);
  assert.equal((eventTime({ ...event, end: '2026-11-06T15:00:00Z' }).match(/2026/g) ?? []).length, 2);
  assert.match(eventTime({ ...event, allDay: true, start: '2026-11-05', end: '2026-11-06' }), /5.*Todo el día/);
});
