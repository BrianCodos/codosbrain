import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {LoadingState,ChartFrame} from '../src/loading.tsx';
test('skeleton anuncia una sola carga y reserva la misma altura para gráfico, error y resultado',()=>{
 const pending=renderToStaticMarkup(<ChartFrame height={220} loading hasContent={false} label="Cargando portafolio"><p>Sin historial</p></ChartFrame>);
 assert.match(pending,/height:220px/);assert.match(pending,/aria-busy="true"/);assert.match(pending,/Cargando portafolio/);assert.doesNotMatch(pending,/Sin historial/);
 const ready=renderToStaticMarkup(<ChartFrame height={220} loading={false} hasContent label="Cargando portafolio"><p>Gráfico</p></ChartFrame>);
 assert.match(ready,/height:220px/);assert.match(ready,/Gráfico/);assert.doesNotMatch(ready,/role="status"/);
 const refresh=renderToStaticMarkup(<ChartFrame height={220} loading hasContent label="Actualizando portafolio"><p>Gráfico guardado</p></ChartFrame>);
 assert.match(refresh,/Gráfico guardado/);assert.match(refresh,/Actualizando portafolio/);
 const skeleton=renderToStaticMarkup(<LoadingState label="Cargando cuentas" variant="list"/>);
 assert.equal((skeleton.match(/role="status"/g)||[]).length,1);assert.match(skeleton,/aria-hidden="true"/);
});
