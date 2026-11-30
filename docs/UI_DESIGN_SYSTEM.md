# CodosBrain · sistema de interfaz

> **Versión vigente: Marfil, 30 de noviembre de 2026.** Ver [MARFIL_DESIGN_SYSTEM.md](MARFIL_DESIGN_SYSTEM.md). La paleta, densidad y composiciones de abajo se conservan como historial; sus valores oscuros y decisiones de layout fueron sustituidos por la propuesta Marfil aprobada por Brian.

Estado: implementado, 26 de noviembre de 2026. Este documento sustituye las decisiones de composición contradictorias de la referencia histórica en DESIGN.md. La identidad de Brian se conserva: fondo #101310, superficie #1c211c, marca #898be6 y texto #f6f4f4.

## Producto

El chat será el canal principal del bot personal; el dashboard permite consultar y operar su información estructurada. La UI actual sigue rotulada «Local · sin IA». Una función prevista no se presenta como conectada o disponible. Los datos demo se identifican y no se persisten como datos reales.

## Arquitectura

1. `src/tokens.css`: única definición de paleta base, colores semánticos, tipografía, espacio, radios y tamaño de controles.
2. `src/ui.tsx` + `src/ui.css`: componentes comunes y contrato de interacción.
3. `src/styles.css`, `src/finance.css`, `src/reminders.css`: composición específica de cada dominio.
4. `src/monymi/components/ui`: adaptadores a los componentes comunes. Button, Badge, Card y PageHeader ya delegan; Input/Select mantienen sus APIs y comparten tokens y contrato de error. Typography lee la escala común.
5. `tailwind.config.cjs`: los componentes financieros importados consumen la misma paleta mediante variables RGB, incluyendo transparencias. El nombre histórico `emerald` es un alias de marca, no un estado de éxito. Nuevos estados deben usar nombres semánticos.
6. `shared/event-types.ts`: catálogo único del dominio agenda, usado por formulario, filtro, tarjeta y leyenda. El color representa tipo; el origen es un metadato independiente.

No crear una segunda paleta para una vista nueva ni copiar el estilo de un botón. Los adaptadores permiten seguir migrando componentes especializados sin reescribir su comportamiento financiero.

## Roles de color

| Rol | Token | Valor resuelto | Significado |
| --- | --- | --- | --- |
| Fondo | color-background | #101310 | Lienzo de la aplicación |
| Superficie | color-surface | #1c211c | Panel o tarjeta |
| Elevado | color-raised | #252c25 | Acción secundaria / control |
| Hover | color-navHover | #2b332b | Interacción transitoria |
| Marca | color-primary | #898be6 | Acción principal, progreso y foco |
| Selección | color-accent-soft / color-accent-text | #252633 / #c3c4fa | Opción actual; sin stroke persistente |
| Texto | color-text | #f6f4f4 | Contenido principal |
| Secundario | color-secondary | #c5cdc5 | Apoyo de lectura |
| Metadato | color-muted | #aab4aa | Fechas, ayuda, procedencia |
| Separador | color-divider | #303930 | Agrupación decorativa |
| Campo | color-border | #657365 | Límite identificable del control |
| Éxito | color-success | #99dbcb | Operación confirmada / completada |
| Atención | color-warning | #e3c16f | Umbral o situación que requiere revisar |
| Error | color-danger | #ef9d8f | Error, exceso, acción destructiva |
| Información | color-info | #8ebdf0 | Información neutral destacada |

Los colores de tipo (cita, factura, reunión…) no son estados de validación: siempre incluyen etiqueta textual. Una factura coral no implica por sí misma mora. Google no tiene un color que sustituya el tipo. Los colores personalizados de grupos financieros se conservan; las etiquetas de fondo sólido eligen texto blanco o negro mediante luminancia.

## Escala y densidad

- Espaciado: 4, 8, 12, 16, 20, 24 y 32 px. Una relación clara entre bloque, contenido y acción.
- Cuerpo de dashboard 14 px; ayudas 13 px; metadatos 12 px; título de vista en breadcrumb 17 px; títulos internos 18–20 px; métricas 28 px. Los componentes importados conservan algunas etiquetas de datos densos de 10–11 px; no usar esa excepción para formularios ni contenido principal nuevo.
- Fuentes locales: Lato / Segoe UI; títulos Google Sans con fallback. No se añade CDN.
- Radios: 6 px badges, 8 px controles, 12 px tarjetas. Evitar sombras decorativas y contornos de acento en reposo.
- Botón estándar 40 px en escritorio; compacto 32 px; táctil y móvil 44 px. Todos conservan nombre y estado disabled. El contenido esencial no desaparece al cargar.
- Tarjeta general: 20 px interiores. Evento: 12 px verticales y 16 px horizontales, 8 px entre tarjetas. No tiene altura fija ni relleno reservado para notas cerradas.
- Fecha y rango horario del mismo día comparten una fecha; los eventos que cruzan días mantienen ambas. Bogotá se aplica explícitamente.

## Componentes

| Componente | Uso y contrato |
| --- | --- |
| Button | primary, secondary, ghost, danger; sm/md/lg. `busy` bloquea doble interacción y conserva nombre. El tipo HTML de submit se conserva. `outline` queda como alias compatible de secondary. |
| NavItem | Navegación principal, contextual y presupuestos. `aria-current=page`, selección por fondo y texto; sin borde ni sombra interior. |
| Surface | section/article/div según contenido. Superficie, radio y borde decorativo comunes. |
| Badge | neutral/accent/success/warning/danger/info. Etiqueta textual, nunca solo color. |
| SectionHeader | h2 compacto y acciones de contexto; no crea un segundo h1. |
| EmptyState | Título, explicación y opcional icono. No inventa cifras ni simula contenido. |
| Disclosure | details/summary nativo, abierto/cerrado por teclado, sin espacio de contenido al cerrar. |
| MonthCalendar / MonthNavigation | Cuadrícula y navegación mensual únicas para agenda y finanzas. Selección de día, Hoy y creación contextual. |
| CalendarItemLabel / EventTypeLabel / CalendarLegend | Etiquetas, colores y leyenda de eventos desde el catálogo compartido. |
| CalendarLayout / CalendarAgendaHeader | Calendario seguido de agenda, título de selección y acción para limpiar fecha. |
| Table / TableFrame | Tabla de datos o composición agrupada; una sola base de columnas, scroll y estilos. |
| Input / Select financieros | Etiqueta asociada, error con id, aria-invalid y aria-describedby que conserva ayuda existente. |
| InlineEditableCurrency | Control con nombre, Enter/Espacio abre, Escape cancela y devuelve foco. No cambia reglas de guardado. |

Las vistas antiguas aún conservan composición y controles especializados. La migración de la base está conectada; no se afirma que cada elemento existente sea ya una abstracción común.

## Composición

- Un h1 por vista, integrado en la barra superior. Los valores financieros son párrafos, no títulos de página.
- Chat central en Inicio; métricas y memoria acompañan. Formularios de edición con ancho limitado.
- Una acción principal por grupo de tarea. En agenda, Crear evento junto al mes. Los enlaces para abrir un presupuesto son acciones ghost.
- Movimientos muestra primero su contenido consultable; el formulario de gasto se abre bajo demanda.
- Navegación activa sin strokes. Se conserva un contorno de foco para teclado; no es una selección persistente.
- Tablas con cifras tabulares, encabezados, alineación y scroll dentro del contenedor. El importe editable tiene ancho mínimo para no cortar sus cifras.
- En móvil, navegación horizontal, sin repetir el título contextual ni la tercera fila de accesos a presupuestos. Estos siguen accesibles desde Presupuestos. Agenda en una columna y scroll de página.

## Accesibilidad y comprobación

Los objetivos de contraste son 4,5:1 para texto normal y 3:1 para señales relevantes de controles. Referencias: [contraste mínimo W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [contraste no textual](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html), [foco visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html).

`node scripts/check-ui-contrast.mjs` comprueba 18 pares de tokens y etiquetas de eventos, sin red. Resultado de esta versión: texto/superficie 14,93:1; muted/superficie 7,65:1; botón principal 5,84:1; borde de campo/superficie 3,27:1; tipos de agenda sobre sus tintas entre 5,90:1 y 7,27:1.

Además: enlace de salto, foco visible en botones/campos/summary, estados accesibles, nombre de controles de icono y movimiento reducido. Estos resultados no constituyen certificación WCAG integral ni pruebas con lectores de pantalla externos. Colores personalizados, gráficos, nuevos datos y nuevos componentes necesitan comprobarse en su contexto renderizado.

## Incorporar una nueva vista

Usar el encabezado del shell; componer con Surface, SectionHeader y Button; describir estados vacío/carga/error; elegir roles semánticos y el catálogo del dominio; probar teclado y tamaños 390 px/escritorio; comprobar contraste; documentar cualquier excepción. No agregar hardcodes de marca o estilos de acción primaria aislados.

## Navegación adaptable

Las dos barras se pliegan independientemente a 68px mediante sus controles superiores. SidebarNavItem comparte icono, nombre accesible y tooltip de ratón/foco en portal. El modo Pantalla completa de la barra superior oculta todos los paneles laterales y conserva sus preferencias; Escape restaura el estado previo. Anchos y animación se definen en panels.css, con movimiento reducido y navegación horizontal en móvil. Los datos auxiliares de ContextSidebar siempre corresponden a la subsección seleccionada.

## Toolbar de subsección
Usar PageToolbar (src/page-toolbar.tsx) como primera fila bajo breadcrumb. El título de sección permanece en el shell; context admite recuentos, mes activo o nombre del registro, y children agrupa acciones como Nuevo, Actualizar o Volver. Mantener una única barra visible por vista, sin párrafos introductorios repetidos. PageHeader heredado y FinanceHeader con toolbar delegan en este componente; SectionHeader permanece para títulos internos de tarjetas. Role group con nombre accesible, acciones nativas con tabulación normal, tokens y wrap móvil. No usar role toolbar sin implementar su contrato de flechas/roving focus.

## Tabla compartida
Table de src/data-table.tsx define columnas, renderizadores, accesores value/endValue, tipo de filtro y acciones. Preferir importación directa o el reexport heredado. Reparto uniforme con excepción de Acciones compacta; importes alineados a derecha, cabeceras con aria-sort, filtros con etiquetas y estado del número de filas. Contenedor horizontal enfocable en pantallas estrechas. Usar summary para que indicadores dependan de las filas realmente visibles. Comparación decimal exacta, sin convertir valores monetarios grandes a Number. La procedencia se conserva como dato aunque se retire su etiqueta de las filas.

### Densidad compacta — actualización 2026-11-26
PageToolbar: mínimo 40px; botones 30px, iconos 16px, separación 6px. Las acciones empiezan a la izquierda; contexto informativo a derecha. ToolbarAction ofrece icono con aria-label y title sin perder funcionalidad ni nombre accesible. Divisor continuo hasta los bordes de contenido, utilizando los gutters responsivos. En pantallas táctiles el objetivo de interacción crece a 36px. Esta regla sustituye la alineación derecha de acciones anterior.

### Centrado vertical de la toolbar
PageToolbar es el propietario del espaciado vertical: mínimo 40px con padding simétrico de 5px, grupos centrados y márgenes verticales de controles neutralizados. La página no agrega padding superior cuando contiene la barra. Usar Button/ToolbarAction compartidos; evitar márgenes particulares que desplacen acciones dentro de la fila.

### Calendario y tablas — consolidación 2026-11-30
MonthCalendar y MonthNavigation son las únicas implementaciones visuales de calendario mensual. CalendarLayout apila calendario y agenda; CalendarItemLabel, EventTypeLabel y CalendarLegend comparten el catálogo semántico. CalendarAgendaHeader comparte selección y limpieza. Todos los consumidores usan fechas YYYY-MM-DD; Hoy usa Bogotá. Seleccionar no crea registros; la acción Nuevo usa la fecha elegida.
TableFrame contiene el único elemento HTML table de src. Table aporta filtros y ordenación; TableFrame permite conservar filas agrupadas y expandibles. Columnas de datos equitativas y acciones104px, scroll interno; editor de categorías mínimo1256px para sus controles. Ver docs/UI_COMPONENT_AUDIT.md para la excepción de filtros del editor agrupado.
Ejecutar npm run check:ui para detectar nuevas tablas/cuadrículas independientes y verificar contraste. No sustituye las pruebas de comportamiento ni la revisión en navegador.
