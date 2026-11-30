# Auditoría de componentes — 2026-11-30

## Resultado

Se revisó el código de las vistas y se recorrieron las 24 subsecciones de la navegación actual en el navegador local. Se corrigieron las duplicaciones de calendario y tablas. El shell, la toolbar, la tabla y el calendario tienen una base común; el contenido y las operaciones de cada dominio siguen siendo específicos.

No se afirma que todos los elementos HTML sean un componente React separado ni que todas las funciones futuras estén implementadas. Documentos, IA y conexiones externas conservan sus límites actuales.

## Hallazgos corregidos

| Hallazgo | Cambio |
| --- | --- |
| Tres renderizados de calendario y dos cálculos de cuadrícula | `month-calendar.tsx` renderiza los tres consumidores. `calendar-grid.ts` calcula las fechas; el módulo financiero antiguo solo reexporta. |
| Días, navegación, colores y composición diferentes | `MonthNavigation`, `MonthCalendar`, `CalendarItemLabel`, `CalendarLegend`, `EventTypeLabel`, `CalendarAgendaHeader` y `CalendarLayout` compartidos. |
| Seleccionar día abría un formulario en pagos pero filtraba en agenda | Ambos seleccionan/filtran; pulsar de nuevo deselecciona. Nuevo usa la fecha elegida. Navegar mes limpia selección. Hoy usa la fecha de Bogotá. |
| Calendario financiero ignoraba el lenguaje de tipos de la agenda | Mismo catálogo `shared/event-types.ts`. Pago coral, recordatorio amarillo; categorías y estado siguen siendo metadatos distintos. |
| Agenda de pagos con tarjetas propias y límite oculto de seis pendientes | Usa `Table`, filtros y ordenación por columna; muestra todos los pendientes de la selección. Conserva editar, importe, cuenta y estado. |
| Dos tablas HTML ajenas al componente común | Capturas de inversiones usa `Table`; categorías agrupadas compone `TableFrame`, preservando edición y filas expandibles. Solo `data-table.tsx` contiene `<table>`. |
| Anchos porcentuales distintos y nombres invadiendo columnas | Columnas de datos equitativas y acciones de 104 px; editor con mínimo 1256 px para sus controles. Scroll dentro de la tabla; texto largo acotado y nombre completo en title/entrada editable. |
| Flechas de pagos elevaban la toolbar a 46 px | Botón de icono compartido: controles de 30 px y toolbar de 40 px en escritorio. |
| Estilos antiguos podían introducir divergencias | Retiradas reglas de cuadrículas anteriores; calendario en una sola hoja. Divisor de toolbar continuo también en agenda. |

## Inventario de vistas

Todas usan el shell de `App`, navegación compartida y título en breadcrumb. Los adaptadores financieros `PageHeader`, `Card`, `Badge` y `Button` delegan en la base común.

| Área | Subsecciones revisadas | Composición |
| --- | --- | --- |
| Mi espacio | Resumen | PageToolbar y paneles de resumen; enlaces a dominios. |
| Mis finanzas | Resumen, Presupuestos, Movimientos, Cuentas, Deudas, Calendario de pagos, Inversiones, Archivados | PageToolbar directa o mediante PageHeader/FinanceHeader. Table/TableFrame para datos tabulares, Card/Surface para cuentas y métricas. Calendario común. |
| Calendario | Calendario, Agenda, Pago de facturas, Mis eventos, Archivados, Configuración | Misma vista parametrizada, toolbar, calendario, leyenda y Table. Configuración OAuth conserva formulario específico. |
| Documentos | Biblioteca, Capacidades | Toolbar del shell y estados explícitos de función pendiente. |
| Configuración | General, Mi cerebro, Memoria, Comandos, Actividad, Privacidad, Almacenamiento | Toolbar del shell y contenido específico de ajustes. |

## Contrato para nuevas vistas

- No crear tablas HTML fuera de `data-table.tsx`. `Table` recibe columnas/datos; `TableFrame` admite filas agrupadas o expandibles. Anchos iguales entre columnas de datos; acciones compactas. Alineación derecha para números, izquierda para texto.
- Los filtros y ordenación de `Table` se configuran con `value`, `filter` y `sortable`. El editor agrupado mantiene su búsqueda y filtro por grupo; no se presenta como si tuviera filtros numéricos por todas sus columnas.
- No calcular ni renderizar otra cuadrícula mensual. Adaptar datos a `CalendarItem` sin enviar operaciones de negocio al componente visual.
- Día seleccionado filtra; Nuevo crea con esa fecha; meses adyacentes deshabilitados. Las acciones de un elemento concreto son callbacks del dominio. Google conserva solo lectura y la demo no se guarda.
- Calendario y agenda se apilan en el mismo orden en ambas áreas; cuadrícula de siete columnas. Celdas de 94 px en escritorio y 64 px en móvil, con indicadores de tipo y detalles en la agenda.
- Toolbar con acciones y navegación centradas verticalmente. Puede crecer al envolver controles en una pantalla estrecha; no imponer altura fija que recorte contenido.
- Tokens en `tokens.css`; colores de tipos en `shared/event-types.ts`. Foco de teclado distinto de selección. Los colores acompañan etiquetas, nunca son la única información.
- Formularios monetarios, edición en línea, agrupaciones, chat y gráficos tienen comportamiento especializado. Reutilizar sus bases y adaptadores; no sustituir sus validaciones por una abstracción meramente visual.

## Verificación realizada

- TDD de calendario: prueba inicialmente roja por componente ausente; verde tras implementarlo. Segunda prueba roja porque seleccionar un día abría el formulario; verde con selección, tabla, fecha preseleccionada y cero escrituras durante navegación/cancelación.
- `npm test`: **72/72**. Las pruebas HTTP usan servidores locales y bases aisladas. Una primera ejecución restringida falló por `EACCES` en loopback; la ejecución autorizada completa pasó.
- `npm run typecheck` y `npm run build`: correctos. Build conserva advertencia de bundle mayor de 500 kB; esta auditoría no elimina esa deuda de carga.
- `npm run check:ui`: 55 archivos TSX revisados, tres consumidores de calendario, un renderer de tabla y un cálculo de cuadrícula. 18 pares de contraste pasan. El script comprueba esas fronteras de arquitectura, no certifica toda la accesibilidad.
- Navegador real en 127.0.0.1:3030: título único y toolbar común en las subsecciones, sin desbordamiento horizontal de página en las vistas inspeccionadas. Filtro de presupuestos redujo cuatro filas a Noviembre y se limpió correctamente. Columnas del editor: seis de 192 px más acciones de 104 px.
- Ambos calendarios: 42 días en noviembre, columnas iguales, celda 94 px, toolbar 40 px, botones 30 px. Demo con diez ejemplos y cinco colores; seleccionar día filtra la tabla. Nuevo pago abrió fecha elegida y se canceló sin guardado. Pantalla completa ocultó y restauró paneles.
- Móvil 390 × 844: ambos calendarios con celdas 64 px y siete columnas. Demo con diez indicadores; tabla con scroll interno, sin ampliar el ancho de página. Viewport restaurado al finalizar.
- Sin errores de consola capturados. Capturas en `.test-data/shared-calendar-personal.jpg` y `.test-data/shared-calendar-payments.jpg`.

La revisión visual no ejecutó pagos, conectó servicios ni creó registros personales. Las operaciones de persistencia se verifican con pruebas aisladas, no mediante modificaciones de los datos reales. No equivale a una certificación WCAG ni a comprobar todas las combinaciones posibles de datos y estados.

## Ajuste posterior — traslado de facturas y encabezados
La navegación actual tiene 23 subsecciones: Pago de facturas pasa de Calendario a Mis finanzas > Calendario de pagos. PaymentsWorkspace abre Facturas por defecto y conserva Obligaciones mediante selector en la misma toolbar. Reutiliza ambos adaptadores y almacenes sin copiar registros. La agenda general sigue mostrando eventos de tipo factura.
Corrección de la colisión no detectada anteriormente: los botones .ui-button quedan excluidos de la regla financiera de botones cuadrados con SVG. Los botones de encabezado de Table declaran aspect-ratio:auto y dimensiones automáticas; no añadir heurísticas de icono que alcancen botones con texto. Verificación posterior: 73 pruebas, encabezados legibles en escritorio y móvil, captura .test-data/payment-table-fixed.jpg.

### Suscripciones — 2026-11-30
La sección principal Suscripciones usa los componentes compartidos de navegación, PageToolbar, Table (filtros y ordenación), Button, Badge y Surface. Solo el formulario de dominio y sus datos son específicos. Activas y Archivadas usan la misma tabla; el formulario pasa a una columna en móvil. La conversación ya no muestra eyebrow ni tarjeta introductoria cuando está vacía.

### Calendario — pills y alta contextual (2026-11-30)
EventTypeFilter centraliza la selección múltiple por tipo. MonthCalendar ofrece onCreateDay con botón + por día; Reminders aloja el formulario en la columna del calendario, tanto para agenda general como facturas. Selectores de tipo dentro del formulario siguen siendo de selección única (un evento tiene un tipo).

### Calendario — origen y demo (2026-11-30)
El grupo reutilizable EventTypeFilter admite pill opcional Google Calendar. Tipos = unión; origen Google = intersección; Todos restablece ambos. Reminders combina datos reales con ejemplos de visualización (identificados y no persistidos), y usa ToolbarAction para actualizar y ocultar los ejemplos.
