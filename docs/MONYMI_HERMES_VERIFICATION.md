# Verificación independiente Hermes — Monymi y barra contextual

## Ejecución real tras terminar Codex

Desde 10_app se ejecutó:

```text
npm test && npm run typecheck && npm run build && npm run smoke && node scripts/verify-monymi-components.mjs
exit_code: 0
```

- 22/22 tests aprobados, 0 fallos. Se mantienen los 10 de la base previa.
- Typecheck sin errores y build Vite finalizado; asset index-CPvcQGBF.js.
- Smoke original y ampliado aprobados: ingresos/gastos, referencias inválidas, presupuestos/categorías/asignaciones/archivo/restauración, abonos atómicos/idempotentes, calendario sin falso débito, inversiones por moneda y persistencia/reintentos tras reinicio. Aviso experimental SQLite en Node22, no ocultado.
- `scripts/verify-monymi-components.mjs`, escrito y ejecutado por Hermes, usa happy-dom + testing-library con fetch sustituido por llamadas a store real SQLite :memory:. Cero red/navegador/producción. Comprueba navegación contextual de las seis secciones, las ocho opciones de Mis finanzas y selección recordada. Crea cuenta, presupuesto/categoría, gasto vinculado, deuda/abono, obligación/estado, posiciones COP/USD y archivo/restauración mediante eventos de formularios; saldos e historia correctos. No prueba estilos/layout/renderizado de navegador. Codex no ejecutó esta prueba DOM adicional; su informe describe solo sus propias pruebas.

## Readback del servidor actualizado

Se reinició servidor local. La herramienta process_manage kill no terminó en su plazo; se identificó el PID que escuchaba en 3030 y su comando exacto `node --experimental-strip-types server/index.ts`, y se detuvo solamente ese servidor propio con Stop-Process. Se confirmó puerto libre y se inició `npm start` en nueva sesión administrada `proc_a4ec6dccfb59`.

Lectura posterior exacta de http://127.0.0.1:3030: HTTP200, asset actualizado, /api/state sin gastos/memorias/chat (como antes de reiniciar). /api/finance responde200 con arrays de entidades vacíos y dos grupos de totales COP/USD sin posiciones. SQLite integrity_check=ok. Migración aditiva aplicada a base normal sin datos de prueba cargados.

Monymi original: git status --short vacío tras verificar implementación. No modificación ni consulta de servicios de producción.

## Límites y revisión
Dos revisores independientes (backend y frontend) APROBARON los cambios en alcance local: sin defectos lógicos ni de seguridad bloqueantes detectados. Revisión de backend completa y 1588 líneas del diff frontend leídas sin pérdida. No ejecutaron pruebas: los resultados de ejecución pertenecen a Hermes. Mejoras no bloqueantes: ampliar casos límite de enteros, pruebas DOM de fallos/reintentos/borradores y comparación explícita de versión guardada frente a borrador. QA visual continúa pendiente.

No equivalencia completa con Monymi: funciones locales manuales, sin Firebase/Telegram, cotizaciones, recibos, compartidos, cuotas/intereses avanzados ni producción. Ver MONYMI_INTEGRATION.md para tabla de paridad. Browser/QA visual sigue pendiente por autorización rechazada. No se eludió esa negativa; simulación de componentes no se presenta como navegador.

Respaldo manual consistente pre-migración: data/backups/pre-monymi-20261020-143523.sqlite; integrity_check ok. Snapshot fuente previo en scratch/codosbrain-pre-monymi-20261020-143523.zip (temporal). No respaldos automáticos/remotos configurados. No commit/push/despliegue, IA ni datos reales de Monymi.
