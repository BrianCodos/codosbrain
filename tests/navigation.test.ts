import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { App } from '../src/App.tsx';
import { ContextSidebar, contextual, initialSelection, selectPage, sections } from '../src/navigation.tsx';

test('inicio sin barra contextual y con conversación en menú principal', () => {
  const html = renderToStaticMarkup(createElement(App));
  assert.doesNotMatch(html, /Navegación contextual/);
  assert.match(html, /Conversación/);
  assert.match(html, /Mis finanzas/);
  assert.match(html, /Cargando tu espacio/);
});

test('interacción de componente local: cada sección ofrece sus opciones y recuerda su selección', () => {
  let selection = initialSelection;
  for (const section of sections) {
    const index = Math.min(1, contextual[section].length - 1); const page = contextual[section][index];
    const component = ContextSidebar({ section, selected: selection[section], busy: false,
      onSelect: value => { selection = selectPage(selection, section, value); } });
    const nav = component.props.children[1];
    const buttons = nav.props.children;
    assert.deepEqual(buttons.map((button: any) => button.props.label), [...contextual[section]]);
    buttons[index].props.onClick();
    assert.equal(selection[section], page);
  }
  assert.equal(selection['Mis finanzas'], 'Presupuestos');
  selection = selectPage(selection, 'Memoria', 'Crear');
  assert.equal(selection.Memoria, 'Crear');
  assert.equal(selectPage(selection, 'Memoria', 'Cuentas'), selection);
});



