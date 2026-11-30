# Monymi local en CodosBrain

Actualización: 2026-10-20. Adaptación funcional acotada, no paridad total con Monymi.

## Fuentes reales revisadas, solo lectura

Repositorio de referencia: `C:/Users/brian/CodosBrain/projects/monymi`, revisión indicada en el brief `17dbd482a7d1d1df3874a0f43a46fcaf8aee3fb3`. Se leyeron fragmentos seleccionados de `types.ts`, `components/Layout.tsx`, `BudgetView.tsx`, `ExpenseView.tsx`, `MoneySourcesView.tsx`, `PaymentCalendarView.tsx`, `debts/DebtForm.tsx`, `investments/InvestmentsView.tsx` y `DESIGN_SYSTEM.md`, además del informe `reports/monymi-revision.md`. No se inspeccionaron secretos, dependencias, datos ni producción de Monymi. No se escribió en ese proyecto.

El original utiliza categorías/asignaciones y gastos dentro de presupuestos, fuentes de dinero, cuotas de deuda, recordatorios y posiciones de inversión. Se adaptaron esos conceptos al backend SQLite local existente; no se copiaron servicios Firebase ni se importaron datos. El diseño conserva los tokens de CodosBrain, no los colores de Monymi.

## Mapa de paridad

| Referencia original | Adaptado y conectado a SQLite | Limitación deliberada |
| --- | --- | --- |
| Layout / ViewState | Mis finanzas con ocho vistas propias; segunda barra para cada sección principal | Sin drag/drop, pines, compartidos ni administración de diseño |
| BudgetView / GlobalBudget / BudgetCategory | Crear/editar nombre, límite y periodo; seleccionar; crear categorías y editar asignaciones; ejecución por gastos; archivo/restauración confirmados | Categorías conservan nombre para mantener historia; sin grupos, duplicación, purga ni borrado |
| ExpenseView / Expense | Ingreso/gasto, cuenta y presupuesto opcionales, filtros por cuenta/presupuesto/fechas, origen visible, gastos anteriores Sin asignar | Sin recibos, edición/reversión de movimientos, proyecciones ni importación |
| MoneySourcesView / MoneySource | Efectivo, débito, cuenta bancaria u otra; saldo inicial y saldo derivado | Sin transferencias, tarjeta de crédito, intereses, CDT ni sincronización bancaria |
| DebtForm / Debt / Installment | Capital manual, acreedor, concepto, fecha, abonos, saldo pendiente, corrección de texto sin perder historial | Sin motor de cuotas, tasas, amortización, adjuntos ni reversión de abonos |
| PaymentCalendarView / Reminder | Lista por fecha, obligación con importe, pendiente/atendida reversible | Atender NO paga ni debita; sin notificaciones, recurrencia, compartir ni scheduler |
| InvestmentsView / Investment | Posiciones manuales, cantidad entera, costo/valor por unidad, actualizar valoración, totales separados COP/USD | Sin Yahoo, cotizaciones, FX, fracciones, operaciones, watchlist ni rentabilidad histórica |
| Archivados de Layout | Restauración conserva categorías y movimientos; historia consultable por filtro | No papelera ni purga automática |

## Navegación y conservación de trabajo

- Mi espacio: Resumen con chat y totales reales; Actividad de chat, memorias y movimientos locales.
- Mi cerebro: Conversación y Comandos. Se preservan `/ayuda`, `/gastos`, `/memoria`, `/finanzas`, `/inicio`; el destino anterior `Finanzas` se traduce a `Mis finanzas` en la UI.
- Memoria: Todas, Crear, Procedencia con filtro funcional; se mantiene `MemoryEdit` y su reconciliación explícita.
- Documentos: Biblioteca y Capacidades, ambas explican que la carga no está implementada.
- Preferencias: General, Privacidad, Almacenamiento; información, sin controles ficticios.

Cada sección recuerda su subsección mientras vive la app. Las vistas se ocultan sin desmontar sus formularios, conservando borradores al navegar. Los borradores financieros por presupuesto se conservan en memoria y retienen la versión sobre la cual comenzaron; una edición concurrente exige revisión explícita. Durante escritura la navegación se deshabilita. Las claves pendientes por payload siguen en sessionStorage y se retiran después de confirmar la lectura posterior. No se promete recuperación de todos los borradores tras cerrar/recargar la pestaña.

La barra contextual pasa a fila horizontal en pantallas estrechas. Botones de al menos 44px, `aria-current`, navegación nativa por teclado y estilos de foco. Verificación visual y de teclado en navegador pendiente.

## Persistencia e integridad

Migración aditiva al abrir la base: `CREATE TABLE IF NOT EXISTS finance_records` y `finance_operations`. No se alteran ni borran `expenses`, `memories` o `chat`; no se carga demo. `finance_records` contiene entidades identificadas por `(owner, kind, id)`. `finance_operations` conserva payload y resultado por `(owner, key)`. Se mantiene propietario fijo `local`, no autenticación multiusuario.

Los gastos financieros se guardan en la tabla anterior `expenses`, por lo que `/gastos`, total histórico y el registro anterior siguen siendo coherentes. Los ingresos viven separados y nunca suman al gasto. Los registros anteriores sin referencias se proyectan como Sin asignar sin reescribirlos. Los saldos son saldo inicial + ingresos − gastos; presupuestar no reduce el saldo.

Cada escritura financiera ejecuta `BEGIN IMMEDIATE`: deduplicación, lectura de referencias/estado/propietario, validación, mutación y resultado idempotente dentro de la misma transacción. Un pago con cuenta crea gasto y abono juntos; sin cuenta es informativo y no crea gasto. Fechas reales y periodo validados; categoría debe pertenecer al presupuesto activo; abonos no exceden capital ni preceden la deuda. Ediciones utilizan versión. Archivo no invalida el reintento de una operación ya confirmada.

Importes COP y cantidades son cadenas enteras validadas, hasta 9223372036854775807 por entrada; cálculo/suma con BigInt. Saldo inicial/asignaciones/valoración admiten cero, gastos e ingresos son positivos. Inversiones: costo y valoración POR UNIDAD en pesos COP o centavos USD, cantidad entera positiva. Totales por moneda sin conversión ni doubles financieros. Los saldos pueden ser negativos: no se implementa autorización bancaria de fondos.

Las guardas Host/Origin/token/CSP y loopback siguen intactas. No CORS abierto, login ficticio, cloud ni despliegue remoto. No hay endpoints de eliminación.

## API

Se preservan `/api/session`, `/api/state`, `/api/expenses`, `/api/memories`, `/api/chat`.

`GET /api/finance` devuelve cuentas, movimientos, presupuestos, categorías, deudas, abonos, calendario, posiciones y totales por moneda.

`POST /api/finance/:operation`, siempre con `idempotencyKey` y guardas locales:

| Operación | Campos principales |
| --- | --- |
| accounts | name, type, initialCop |
| movements | kind: expense/income, concept, category, amountCop, date, accountId?, budgetId? |
| budgets | name, limitCop, start, end; edición: id, version |
| categories | budgetId, name, allocatedCop; edición: id, version |
| archive | id, version, archived boolean |
| debts | creditor, concept, principalCop, date |
| debt-text | id, version, creditor, concept |
| payments | debtId, amountCop, date, accountId? |
| calendar | concept, amountCop, date |
| attend | id, version, attended boolean |
| investments | symbol, currency COP/USD, quantity, costMinor, valueMinor |
| valuation | id, version, valueMinor |

## Verificación y siguiente alcance

22 tests pasan, conservando los 10 anteriores. Typecheck, build y smoke ampliado pasan. Evidencia por corte en [MONYMI_TDD.md](MONYMI_TDD.md). Fixtures exclusivamente en `.test-data`; esta sesión no abrió `data/codosbrain.sqlite`. La migración de la base normal ocurrirá cuando Hermes reinicie el servidor. No se reinició ni terminó ningún proceso ajeno.

El smoke verifica los endpoints, HTTP 400/403, dos solicitudes de abono simultáneas, persistencia/reintento tras reinicio, assets de build y HTTP dev. Tests adicionales verifican migración de esquema anterior, rollback SQLite inyectado, otra conexión y referencias de otro propietario. No es prueba exhaustiva de concurrencia multiproceso.

No se abrió navegador ni URL en navegador ni se intentó eludir la denegación. SSR verifica estructura; el test de componente ejecuta callbacks de la barra y comprueba selección, sin DOM/navegador. No se instaló una librería de DOM ni se afirma que los formularios hayan sido recorridos visualmente. Próxima aceptación: QA real de formularios, foco, viewport móvil y reload cuando exista autorización. Las funciones avanzadas de la tabla, autenticación, exportación, cifrado, backups automáticos e IA quedan pendientes.

## Ampliación y excepción autorizada — 2026-10-20

Brian redujo la importación solicitada a un único presupuesto: Octubre, leído en https://monymi.web.app/ con login realizado por él. Se importaron 8 grupos, 27 categorías y 23 movimientos a SQLite; extracción y copia previa en data/ excluido de Git. Sin cambios en producción ni sincronización permanente. Los IDs son locales; la referencia de importación por nombre/año no sustituye los IDs originales que la UI no expone.

Ahora disponibles: lista/búsqueda de presupuestos, detalle e historial, grupos por nombre y categorías completadas/reabiertas. Ejecución incluye asignaciones completadas; gasto registrado conserva solo movimientos. Se añaden POST /api/finance/monymi-import (copia validada, atómica e idempotente) y POST /api/finance/category-status (id, version, completed). categories acepta group opcional. GET finance devuelve executedCop y allocatedCop en presupuestos, y executedCop en categorías.

26 tests, typecheck, build y smoke pasan. Servidor local reiniciado con autorización y datos comprobados por HTTP después del reinicio. Detalles, semántica de la fuente, periodo definido localmente y límites en IMPLEMENTATION.md. No implica paridad total ni QA visual local aprobada.

## Traslado de interfaz y flujos — 2026-10-20

La UI financiera ya sigue la composición de Monymi con tokens CodosBrain: presupuesto activo en la segunda barra, métricas/progreso, grupos plegables y Card/Tabla/Gráfica/Historial; páginas de acción en lugar de formularios siempre abiertos. Resumen, cuentas, deudas, inversiones y archivados usan tarjetas y acciones contextuales. Calendario mensual y agenda basados en calendarGrid.ts copiado del repositorio original.

Nuevas operaciones: groups (budgetId, name) y duplicate-budget (id, version, name, start, end), con idempotencyKey. Duplicar conserva categorías/grupos/asignaciones, reinicia completados y no copia gastos ni origen de importación. GET finance devuelve groups. tests y smoke cubren estas operaciones.

29 tests, typecheck, build y smoke pasan. Navegador local autorizado y recorrido de escritorio ejecutado; móvil y auditoría exhaustiva de accesibilidad pendientes. Se conservó el estado financiero durante reinicio autorizado. Ver IMPLEMENTATION.md para fuentes, evidencia RED/GREEN, captura y lista concreta de funciones originales aún no trasladadas. No se declara paridad total ni se habilita sincronización de producción.

## 2026-11-26 — Integración del código original

Fuente verificada: BrianCodos/monymi main, commit 17dbd482a7d1d1df3874a0f43a46fcaf8aee3fb3. Código adaptado en src/monymi; puente local en src/monymi-workspace.tsx y src/monymi-adapter.ts. Los scripts vendor-monymi* son registros de extracción inicial: NO regenerar encima de las adaptaciones sin revisión.

| Sección | Código reutilizado y estado |
| --- | --- |
| Resumen | HomeView con saldos, deuda y próximos pagos locales; monedas separadas |
| Presupuestos | BudgetView original, grupos plegables, edición inline, Card/Tabla/Gráfica/Historial, filtros, orden por arrastre, categorías y edición de gastos; nuevo presupuesto con periodo explícito |
| Movimientos | ExpenseView y AddExpenseModal originales; se conserva adicionalmente el registro de ingresos y filtros globales de CodosBrain |
| Cuentas | MoneySourcesView; efectivo, débito, crédito, ahorro, CDT y otros; creación/edición local, tasas informativas |
| Calendario de pagos | PaymentCalendarView; calendario, agenda, categorías, colores, alta/edición y estado atendido local; sin débito implícito |
| Archivados | ArchivedBudgetsView; restauración local con confirmación |
| Deudas | DebtList original adaptado; capital y abonos existentes, sin cuotas/intereses automáticos |
| Inversiones | PortfolioList original adaptado; valoración manual exacta por moneda, sin mercado en vivo |

No se declara paridad completa: no compartir/colaboración, adjuntos, notificaciones/recurrencias, papelera/borrado, pines, motor completo de crédito ni watchlist/cotizaciones. No se ha conectado Monymi a producción. Se conserva la copia puntual previa de Octubre. Resultados reales de tests/QA y límites en IMPLEMENTATION.md.

## Actualización 2026-11-26
Índice tabular de presupuestos con búsqueda, creación y apertura de detalle incorporado. Se importaron por autorización expresa exclusivamente Noviembre 2026 y DIciembre 2026 desde UI autenticada; copias locales verificadas, sin modificar Monymi. 53 categorías y 29 movimientos nuevos en total, preservando los presupuestos previos. Periodos locales abarcan historial, sin asumir periodos de origen. Totales, backup, pruebas y límites documentados en IMPLEMENTATION.md. Continúan vigentes las limitaciones de paridad anteriores.
