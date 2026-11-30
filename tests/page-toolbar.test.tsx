import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { PageHeader } from '../src/monymi/components/ui/PageHeader.tsx';

test('cabecera de subsección usa toolbar semántico y no repite descripciones', () => {
  const html = renderToStaticMarkup(<PageHeader title="Calendario de pagos" subtitle="Texto redundante" action={<button>Nuevo pago</button>} />);
  assert.match(html, /Herramientas de Calendario de pagos/);
  assert.match(html, /Nuevo pago/);
  assert.doesNotMatch(html, /Texto redundante/);
  assert.doesNotMatch(html, /<h2/);
});
