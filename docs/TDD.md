# TDD — evidencia real

2026-10-20. Runtime local ejecutado: `.tools/node/node.exe --version` → `v22.23.2`. Resuelto el bloqueo histórico de Node/npm. No hubo descarga ni instalación en esta sesión.

## Cortes ejecutados en orden

Cada RED de la tabla se ejecutó antes de implementar el comportamiento correspondiente. Los resultados son resúmenes de la salida real, no transcripciones fabricadas.

| Corte | Comando / RED observado | Implementación mínima y GREEN |
| --- | --- | --- |
| Gasto persistente e idempotente (test preexistente) | `node --experimental-strip-types --test tests/expenses.test.ts`: `ERR_MODULE_NOT_FOUND` para `server/store.ts`; 0 pass, 1 fail | SQLite vacío, inserción y relectura/reapertura; 1 pass, 0 fail |
| Validaciones y conflicto de clave | Mismo comando: `Missing expected exception.`; 1 pass, 1 fail | Rechazo de importes no canónicos, cero, negativos, decimales, no finitos, tipos numéricos, exceso; fecha real, campos y clave; transacción y conflicto; 2 pass, 0 fail |
| Memoria editable | `node --experimental-strip-types --test tests/memory.test.ts`: `store.listMemories is not a function`; 0 pass, 1 fail | Crear/reintentar, procedencia, marcas de tiempo, versión, edición por ID propio y reapertura; 1 pass, 0 fail |
| Chat local | `node --experimental-strip-types --test tests/chat.test.ts`: `store.listChat is not a function`; 0 pass, 1 fail | Comandos de consulta/navegación, suma BigInt, entrada y respuesta persistidas juntas, sin registrar desde prosa; 1 pass, 0 fail |
| Guardas y API HTTP | `node --experimental-strip-types --test tests/http.test.ts`: `ERR_MODULE_NOT_FOUND` para `server/app.ts`; 0 pass, 1 fail | Host/Origin/token, bind loopback, endpoints con persistencia; 1 pass, 0 fail |
| Interfaz React inicial | `tsc --noEmit false --rewriteRelativeImportExtensions --outDir .test-data/compiled`: TS2307, módulo `../src/App.tsx` ausente | Render SSR de navegación accesible, avisos y estado inicial sin inventar registros; `node --test .test-data/compiled/tests/ui.test.js`: 1 pass, 0 fail |

Los comandos `node` de los cortes se ejecutaron mediante `./.tools/node/node.exe` en PowerShell. Se añadieron validaciones de negocio sucesivamente, sin escribir todos los tests e implementación en lotes separados.

## Incidencias reales durante el ciclo

- El test HTTP inicialmente usó `fetch` para enviar un Host hostil. Node no aplicó esa cabecera y devolvió 200, produciendo `200 !== 403`. Se corrigió el instrumento a `node:http.request` para enviar el Host real; las guardas devolvieron 403 y el corte quedó verde. No se relajó la protección.
- Intento inicial de UI con `node --import tsx --test tests/ui.test.ts`: `uv_os_get_passwd returned ENOMEM`. Fallo de infraestructura, no RED de comportamiento.
- Intentos de bundling del test con esbuild: `Cannot read directory "../..": Access is denied.` Tampoco cuentan como RED. No se exploraron runtimes externos.
- TypeScript local sí ejecutó, produjo el RED TS2307 y después compiló la interfaz. Los scripts finales no usan tsx/esbuild directamente.

## Regresión adicional y verificación final

Se añadió `tests/atomic.test.ts` después de los cortes: provoca errores SQLite con disparadores en una base sintética, verifica que no queda registro ni se consume la clave, retira el disparador de prueba y reintenta. Pasó desde la primera ejecución; es regresión adicional, **no se presenta como un nuevo ciclo RED/GREEN**. No exigió cambiar implementación. El smoke de proceso también se añadió como verificación de integración posterior, no como RED previo.

Última suite: `npm test` → 7 tests, 7 pass, 0 fail. `npm run typecheck` → exit 0. `npm run build` → exit 0 (Vite 8.3.4, 17 módulos). `npm run smoke` → `SMOKE OK: build servido, assets 200, base vacía, gasto idempotente, memoria editada, chat, origen 403, persistencia tras reinicio y dev HTTP.`

SQLite emitió `ExperimentalWarning: SQLite is an experimental feature and might change at any time`; no se silenció. Fixtures conservados bajo `.test-data/`, sin borrado de registros.

## Navegador: pendiente, no aprobado

Se intentó abrir Chrome en `http://127.0.0.1:3030` con una base sintética separada. El control de permisos del navegador respondió: `The user declined permission for this action` y negó acceso al origen. No se abrió la página ni se eludió el rechazo. No hay evidencia de clics, recorrido de formularios, reload en navegador, capturas, consola limpia o validación móvil. SSR, HTTP y reinicio de proceso no sustituyen esas comprobaciones.
