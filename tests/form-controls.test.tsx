import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import * as Controls from '../src/form-controls.tsx';

test('field molecule composes labelled control, hint and error without losing native attributes', () => {
  const html=renderToStaticMarkup(<Controls.Field label="Importe" hint="Pesos colombianos" error="Introduce un importe positivo" id="amount">
    {props=><Controls.InputControl {...props} type="number" min="1" required aria-describedby={`${props['aria-describedby']} external-help`}/>}
  </Controls.Field>);
  assert.match(html,/for="amount"/);
  assert.match(html,/aria-describedby="amount-hint amount-error external-help"/);
  assert.match(html,/aria-invalid="true"/);
  assert.match(html,/min="1"/);
  assert.match(html,/required=""/);
  assert.match(html,/id="amount-error"/);
});

test('control atoms preserve native semantics, selected option and textarea value',()=>{
  const html=renderToStaticMarkup(<><Controls.InputControl type="checkbox" aria-label="Incluir" defaultChecked/><Controls.SelectControl aria-label="Moneda" defaultValue="COP"><option value="COP">COP</option></Controls.SelectControl><Controls.TextareaControl aria-label="Notas" defaultValue="Texto"/></>);
  assert.match(html,/type="checkbox"/);assert.match(html,/checked=""/);
  assert.match(html,/selected=""/);assert.match(html,/>Texto<\/textarea>/);
});
