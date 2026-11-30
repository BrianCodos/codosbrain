# Evidencia TDD Monymi local — 2026-10-20

Runtime `.tools/node/node.exe`; PowerShell: `$env:PATH=(Join-Path $PWD '.tools/node')+';'+$env:PATH`. Dependencias ya presentes, sin instalación/red externa. Baseline ejecutado antes de editar: 10 tests, 10 pass, 0 fail.

Por corte se añadió el test de comportamiento, se ejecutó RED y se implementó el comportamiento hasta GREEN. Se añadió la vista correspondiente durante cada corte; en los dos primeros, después del GREEN del backend y antes del siguiente corte. La composición de las vistas en App se completó con el corte de navegación. Los logs están en `.test-data/monymi-red-N.txt` y `monymi-green-N.txt`.

| Corte | RED real | GREEN real |
| --- | --- | --- |
| 1 Cuentas/movimientos | 11 tests: 10 pass, 1 fail; finance todavía inexistente | 11/11; saldo 850, ingreso separado, A B A sin duplicado, referencia inválida rechazada |
| 2 Presupuestos | 12: 11 pass, 1 fail; operación desconocida | 12/12; categorías, edición/versiones, ejecución, archivo/restauración e historia |
| 3 Deudas | 13: 12 pass, 1 fail; operación desconocida | 13/13; abono con cuenta, informativo, exceso rechazado, retry |
| 4 Calendario | 14: 13 pass, 1 fail; operación desconocida | 14/14; atender sin gasto y fecha imposible rechazada |
| 5 Inversiones | 15: 14 pass, 1 fail; operación desconocida | 15/15; cantidades enteras y totales COP/USD separados |
| 6 Segunda barra | 16: 15 pass, 1 fail; falta navegación contextual en markup | 16/16; barra accesible, nombre Mis finanzas; luego regresión de callbacks para todas las secciones |
| 7 Edición de asignación/valoración | 18: 17 pass, 1 fail; categoría duplicada en vez de editar | 18/18; misma identidad y control de versión |
| 8 Borradores por presupuesto | 19: 18 pass, 1 fail; implementación inicial no conserva borrador | 19/19; aislamiento A/B y versión original hasta reconciliar |
| 9 Corrección textual de deuda | 22: 21 pass, 1 fail; operación desconocida | 22/22; capital/abonos intactos tras corregir texto |

Incidencias reales: en el corte 1 el primer intento de implementación daba saldo 1050 en vez de 850 porque los valores por defecto tapaban la referencia de cuenta del gasto nuevo; se corrigió el orden de proyección antes del GREEN. En el corte 7 hubo un error de tipos en la unión del registro base, corregido antes del GREEN. En el corte 9 el primer intento de test no compiló por el tipo inferido de la proyección: no se contó como RED conductual; se corrigió el test, se retiró temporalmente la rama recién añadida, se ejecutó el fallo por operación desconocida y se restituyó para el GREEN. No se presentan errores de compilación como pruebas de comportamiento.

Pruebas de regresión adicionales, escritas para garantías ya implementadas (no se afirma RED previo):

- Callbacks del componente ContextSidebar y selección independiente de todas las secciones; rechazo de subsección ajena.
- Base fixture creada con las tres tablas anteriores: igualdad de gastos/memorias/chat después de migrar, importe mayor que Number.MAX_SAFE_INTEGER intacto, reabrir y reintentar cuenta sin duplicar.
- Trigger SQLite sintético que falla después de insertar gasto y antes de guardar abono: rollback de gasto/saldo/clave; retry posterior válido; referencia de otro propietario rechazada; segunda conexión no duplica.

Los 10 tests previos permanecen sin modificación, incluyendo pendingKey A respuesta perdida → B → A y MemoryEdit ante PATCH/refresh fallidos y conflicto.

## Comprobación final

- `npm test`: 22 tests, 22 pass, 0 fail.
- `npm run typecheck`: exit 0.
- `npm run build`: exit 0, Vite 8.3.4.
- `npm run smoke`: exit 0; build servido, assets 200, gasto anterior, memoria editada, chat, rechazo de origen/token, todos los nuevos endpoints y estado financiero idéntico tras reinicio. Retry del abono tras reinicio no altera estado. Incluye abonos HTTP simultáneos y corrección de texto.

Logs finales: `.test-data/monymi-final-test.txt`, `monymi-typecheck.txt`, `monymi-build.txt`, `monymi-smoke.txt`. Fixtures conservados, solo sintéticos. No se leyó/escribió la base normal para verificar.

Límite: ninguna prueba de navegador. SSR no es interacción; los callbacks de componente no equivalen a DOM, foco real, formularios en navegador ni QA visual. No se abrió URL/navegador ni se instaló herramienta externa. SQLite mantiene la advertencia experimental de Node 22.

## 2026-11-26 — Componentes originales

- monymi-actions: RED en renombrado de categoría y orden desconocido; GREEN tras actualización transaccional de historial y orden validado. Segundo corte RED/GREEN de grupos importados; tercer corte RED/GREEN de edición de cuentas y tipos Monymi.
- monymi-calendar: RED operación desconocida; GREEN con categorías, fechas/horas, actualización por versión y atendido sin débito.
- monymi-adapter: módulo inicialmente ausente; conversión segura verificada. Corrección posterior de fechas con RED reproducido (sufijo horario incompatible con fecha inclusiva) y GREEN manteniendo YYYY-MM-DD.
- monymi-source-ui: regresión DOM del código original; tabla, historial y guardado rechazado sin perder campos ni anunciar éxito. Separada de la prueba visual real.
- Suite de cierre: 44/44, typecheck/build/smoke OK. QA desktop y móvil real descrita en IMPLEMENTATION.md. No se verificaron mutaciones de arrastre sobre datos personales ni servicios externos.

## Índice y snapshots Noviembre/Diciembre — 2026-11-26
RED: tests/budget-index.test.tsx importaba budget-index.tsx inexistente. GREEN tras implementación: tabla, exclusión de archivados, disponible basado en ejecutado, búsqueda, selección, formulario y retorno. 47/47 tests finales; typecheck/build/smoke correctos. Snapshots reales validados en memoria con totales independientes de la UI, luego persistidos y verificados; no se usan como fixtures del test suite. Ver IMPLEMENTATION.md para evidencia y límites.
