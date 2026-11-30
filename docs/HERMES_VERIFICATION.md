# Verificación independiente de Hermes — primera base local

Hermes ejecutó desde la raíz `10_app`, fuera de la sesión implementadora Codex:

```text
npm test && npm run typecheck && npm run build && npm run smoke
exit_code: 0
```

- Tests: 7/7 aprobados, 0 fallos. SQLite emite aviso experimental en Node 22.23.2.
- Typecheck: sin errores.
- Build: Vite 8.3.4 finaliza y produce dist/index.html y assets.
- Smoke real: HTML y assets HTTP 200, base sintética vacía inicial, gasto idempotente, memoria editada, chat persistente, origen externo rechazado 403, persistencia tras reinicio y HTTP del modo dev.
- Datos sintéticos conservados por smoke en `.test-data/smoke-YZF0Dw/test.sqlite`, ignorados en Git. No se usaron datos reales.
- Lectura exacta del servidor local `http://127.0.0.1:3030`: HTTP 200 y `/api/state` devuelve `{"expenses":[],"memories":[],"chat":[],"totalCop":"0"}`. Sin datos precargados en la base del producto.
- No se ejecutó verificación visual de navegador desde Hermes: Codex reportó permiso rechazado al intentar abrir Chrome y se respeta esa negativa, sin reintentar mediante otro mecanismo.
- Revisión independiente de código: NO aprobada en primer ciclo, sin defectos concretos de seguridad detectados, pero dos errores lógicos: reemplazo de claves idempotentes pendientes al cambiar payload; edición de memoria atascada con versión antigua tras guardado de resultado ambiguo/conflicto. Dictamen conservado en docs/REVIEW_FIXES.md. Nuevo proceso Codex enfocado en corregirlos con regresiones. No confundir tests actuales con aceptación final ni con auditoría completa de seguridad.

## Segunda ejecución independiente tras las correcciones
`npm test && npm run typecheck && npm run build && npm run smoke` nuevamente ejecutado por Hermes: exit 0, 10/10 tests aprobados, 0 fallos. Se incluyen regresiones A->B->A con respuesta perdida y recuperación de edición de memoria con conflicto/refresh fallido. Build actualizado index-Colu0J1x.js. Smoke conserva base sintética `.test-data/smoke-t3Vhel/test.sqlite`. Segundo dictamen estático APROBADO tras proporcionar diff completo sin líneas truncadas. Revisor independiente leyó 1034 líneas y no encontró defectos lógicos ni de seguridad bloqueantes en alcance local. Verificación de navegador aún no realizada.

El proceso iniciado por Codex terminó; Hermes inicia servidor administrado mediante `npm start`, sesión `proc_c6a2f93b86ed`. Readback exacto confirma HTTP 200, asset actualizado y `/api/state` vacío en `http://127.0.0.1:3030`.

Límites: primera base de desarrollo local, sin IA, login productivo, cifrado de aplicación ni respaldos configurados. No usar datos sensibles ni exponer a red. No commit, push o despliegue. La aplicación NO reutiliza la sesión de ChatGPT/Codex para API de IA.
