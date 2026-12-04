# Marfil · sistema de diseño de CodosBrain

Contrato vigente de composición, Atomic Design y escalamiento para agentes: [DESIGN_SYSTEM_AGENT_GUIDE.md](DESIGN_SYSTEM_AGENT_GUIDE.md). Auditoría y límites: [AUDIT_UI_UX_SECURITY_2026-12-03.md](AUDIT_UI_UX_SECURITY_2026-12-03.md). Las descripciones históricas siguientes registran la evolución, no sustituyen ese contrato.

Implementado el 30 de noviembre de 2026 por petición de Brian, a partir de las cinco propuestas aprobadas. Esta especificación sustituye la paleta oscura y la escala anterior de DESIGN.md y UI_DESIGN_SYSTEM.md. Las imágenes son referencias de composición: la app muestra sus datos reales, sus estados vacíos y sus capacidades efectivamente implementadas.

## Capas y propiedad

1. **Tokens — `src/tokens.css`.** Única paleta de la interfaz, roles de color, escala tipográfica, pesos, espacios, radios, controles y dimensiones principales del shell. Los canales `--palette-*` son primitivos; las vistas consumen `--color-*`, `--text-*`, `--space-*` y roles de layout. Cambiar un rol cambia todos sus consumidores.
2. **Primitivas — `src/ui.tsx` / `src/ui.css`.** Button, NavItem, Badge, Surface, SectionHeader, EmptyState y Disclosure conservan semántica HTML, foco, nombres accesibles y estados de carga.
3. **Composiciones — `src/workspace.css`.** MetricCard (`dl/dt/dd`), WorkspaceSplit (contenido seguido de `aside` identificado), CardGrid y patrones de registros. Se adaptan sin duplicar contenido ni operaciones.
4. **Shell — `src/app-header.tsx`, `src/panels.css`.** Marca, buscador de secciones, breadcrumb, acciones, rail y navegación contextual. El buscador deriva de `navigation.tsx`; no mantiene un segundo catálogo ni pretende buscar datos personales. Enter abre la primera coincidencia, Tab recorre resultados y Escape cierra.
5. **Dominios.** Las vistas deciden qué datos, filtros y acciones mostrar. Table/TableFrame y MonthCalendar siguen siendo los únicos renderizadores de tablas y meses. El calendario usa ReminderCard en su inspector y Table en la vista tabular. Ambos invocan las mismas acciones de evento.
6. **Compatibilidad financiera.** StatCard y Metric delegan en MetricCard; Card, Button y Badge ya delegan en la base. Tailwind toma colores, tipografía, pesos y escala de espacio de los tokens. La clase histórica `dark` de los adaptadores solo selecciona sus utilidades heredadas: sus colores resueltos ahora pertenecen a Marfil; no es un segundo tema.
7. **Gráficos y personalización — `src/design-system.ts`.** chartTheme usa referencias CSS para ejes, series y tooltips. categorySwatches contiene valores serializables para selectores de color y registros del usuario; son datos de personalización, no otra paleta de la app. Los colores ya guardados no se reescriben. contrastText calcula el contraste de estos colores particulares.

## Roles visuales

| Uso | Token | Valor base |
| --- | --- | --- |
| Lienzo | `--color-background` | Marfil #f8f6f1 |
| Panel | `--color-surface` | #fdfbf7 |
| Acción primaria | `--color-primary` | Oliva #5b6f41 |
| Selección | `--color-accent-soft` / `--color-accent-text` | Salvia / oliva oscuro |
| Texto | `--color-text` | #262722 |
| Ayuda y metadatos | `--color-muted` | #68685e |
| Divisor / campo | `--color-divider` / `--color-border` | Roles diferentes: decoración / límite de interacción |
| Estado | `--color-success`, `--color-warning`, `--color-danger`, `--color-info` | Siempre acompañado de texto |
| Tipo de evento | `--color-event`, `--color-reminder`, `--color-medical`, `--color-bill`, `--color-meeting` | Catálogo compartido, independiente del origen |

Tipografía local Segoe UI, Google Sans/Lato como alternativas y sans-serif final. Sin CDN. Cuerpo 14, metadatos 12–13, títulos internos 16–18, página 22 y métricas 24 px. Peso 400 para lectura, 500 para etiquetas/títulos y 600 para énfasis. No usar negrita de 700/800 para toda la jerarquía.

Controles de 34 px y compactos de 30 px en escritorio; objetivos de 44 px en móvil/táctil. Campos móviles de 16 px. Tarjetas de 16 px interiores, separación habitual de 16 px. Rail de 60 px, menú contextual de 184 px, cabecera de 56 px e inspector de 300 px. Los nombres semánticos permiten ajustar densidad sin cambiar cada vista.

Los breakpoints de CSS, coordenadas de iconos, proporciones de columnas, tamaños de gráficas y cálculos de posicionamiento son geometría del componente, no valores de marca. Las hojas de dominio conservan restricciones propias de tablas y formularios; no se resuelven con un componente genérico que ignore su contenido.

## Aplicación de las cinco vistas

- **Inicio:** chat central real, métricas derivadas de datos y panel de agenda/finanzas/información. Si se abre el panel de conversación, el chat central se desmonta para evitar dos compositores visibles.
- **Finanzas:** métricas y tarjetas compartidas; monedas independientes, tablas y acciones existentes conservadas. No se inventaron cifras ni series del mockup.
- **Calendario:** mes y tarjetas de agenda en dos columnas, una columna en pantallas estrechas; filtros por tipo y origen conservados. Los ejemplos conservan su identificación interna, sin etiquetas demo en la interfaz por petición de Brian.
- **Información:** lista seleccionable y detalle con evidencia, origen y acciones. El detalle se deriva de los resultados visibles: filtrar no deja a la vista otro correo oculto. Sin correo conectado, muestra vacío real.
- **Memoria:** búsqueda, tarjetas y detalle de procedencia/fechas/versión, con edición mediante el flujo existente y sus controles de conflicto. No inventa categorías ni historial que el modelo de datos no conserva.

Memoria permanece dentro de Configuración para conservar la navegación funcional vigente. Es accesible desde el buscador del shell y el inicio.

## Barra contextual de herramientas

La ruta y las herramientas de la vista activa comparten la barra superior del contenido. El shell monta `SectionTools` y cada sección entrega sus controles con `PageToolbar`. Las acciones generales, el buscador de la sección, los filtros y los cambios de vista van en esa barra. Al navegar, la barra muestra únicamente las herramientas visibles del destino. Las acciones de un registro permanecen en su tarjeta o en su vista de lectura. Los botones que envían o cancelan formularios conservan su asociación con el formulario. En pantallas estrechas, los controles pueden ocupar varias líneas.

En Notas, la biblioteca reúne Nueva nota y Buscar notas. La vista de lectura ofrece Volver, Editar y Compartir. El componente de enlace se habilita por registro de forma explícita.

## Reglas para nuevas vistas

Componer con Surface, SectionHeader, Button, MetricCard, WorkspaceSplit y CardGrid. Para datos tabulares usar Table; para meses usar MonthCalendar. Usar etiquetas nativas en campos y un solo h1 del shell. Elegir roles semánticos y variantes, no valores hex ni tamaños de fuente arbitrarios. No copiar métricas, botones, calendarios o tooltips financieros.

`npm run check:ui` bloquea colores literales en TSX/CSS fuera de tokens, tamaños arbitrarios de texto y tipografía numérica directa en CSS. También detecta tablas/calendarios independientes. La prueba `marfil-theme.test.ts` verifica el contrato de tema y roles. Estas comprobaciones no sustituyen la revisión visual.

## Verificación y límites

Contraste automatizado: texto/superficie 14,56:1; metadatos/superficie 5,45:1; botón primario 5,53:1; bordes de control/superficie 3,60:1; tipos de evento sobre sus tintas 4,86–5,43:1. No equivale a una certificación de accesibilidad ni cubre todos los colores personalizados.

Revisión real en navegador local a 1440×900 y 390×844: inicio/chat, finanzas, calendario, información vacía, memoria vacía/formulario, selección de día y búsqueda por teclado. Sin errores de consola observados. Las tarjetas de correos y memorias con contenido se prueban con fixtures sintéticos en componentes: no se escribieron ejemplos en los datos personales para conseguir capturas.

Gmail/Gemini conservan su configuración anterior y el chat ofrece los comandos disponibles. No hay publicación remota ni conexión adicional por este cambio visual.

## Variante oscura y presentación limpia — 2026-11-30

`src/theme.tsx` aplica `data-theme` al documento antes de montar React. El botón sol/luna de la cabecera utiliza Button y nombres accesibles; alterna entre Marfil y oscuro, guardando `codosbrain:theme` en localStorage. Una preferencia inválida o almacenamiento inaccesible usa Marfil. La variante `:root[data-theme=dark]` redefine únicamente paleta, sombras y colores semánticos de eventos en tokens.css. Todos los componentes y adaptadores financieros heredan el tema; no duplicar estilos por pantalla.

El guard de contraste verifica ambos conjuntos por separado: texto/superficie oscuro 14,43:1, metadatos 7,70:1, botón primario 9,05:1, controles 4,46:1 y tipos de evento sobre tintas 6,12–7,23:1. Mantener los mismos roles tipográficos y espaciados compactos entre temas.

Retirados el banner de ejemplos, sus etiquetas y las notas explicativas ficticias, junto con los avisos sin IA del chat. Los diez eventos siguen disponibles como antes. Los prefijos antiguos de las respuestas del sistema se omiten al renderizar el historial; los mensajes originales y datos personales no se modifican. Este cambio de presentación no añade capacidades de interpretación al chat ni persistencia de los ejemplos.

## Resumen financiero compacto — 2026-11-30

El resumen financiero compone `BudgetPlan`, `PaymentList`, `MoneyMetric`, `Surface` y `Button`. Las geometrías de listas, categorías y cabeceras residen en `finance-dashboard.css`; colores, espaciados y tipografía continúan usando los tokens globales. El selector de presupuesto y enlace de detalle comparten cabecera; los tres totales forman una banda; cada categoría mantiene nombre, progreso y relación gastado/asignado en la misma fila. Los cálculos siguen usando las utilidades existentes de presupuesto y categorías.

`MoneyMetric` amplía la métrica semántica mediante su slot de acción. Cada tarjeta guarda su preferencia en `codosbrain:money-hidden:<clave>`; al ocultarse no renderiza el importe, ni lo conserva en atributos de accesibilidad. Solo afecta a esa tarjeta; otras vistas de cuentas y movimientos mantienen su contenido. No es autenticación ni cifrado.

`PaymentList` ofrece fecha, concepto, estado e importe con semántica de lista. La fuente `preview-payments.ts` genera cuatro pagos por mes con IDs estables e importes exactos en cadenas COP. Los próximos cuatro vencimientos se reutilizan en inicio y resumen financiero; calendario/agenda proyectan el mismo mes. Se conservan los ocho eventos de otros tipos, para un total de doce ejemplos mensuales. Ningún fixture escribe al almacenamiento ni altera métricas contables. Las obligaciones registradas conservan su destino y acciones independientes.

Revisión visual real en oscuro y Marfil, ancho de escritorio 1766 y móvil 390. Movimientos de una sola fila, importes alineados, selector de privacidad persistente tras recarga, pagos coincidentes entre inicio/resumen y diciembre en calendario. Sin desbordamiento horizontal del documento ni de las filas móviles comprobadas.

### Filtros de calendario — 2026-12-03

Por instrucción explícita de Brian, los filtros de tipo y Google Calendar usan SectionFilters dentro de la vista, inmediatamente encima del calendario. Fecha, crear, hoy, selector de vistas y actualizar permanecen en PageToolbar. Esta excepción evita el desbordamiento de la barra contextual. Notificaciones usa NotificationCenter/NotificationCard compartidos, dialog nativo, tokens semánticos y estados persistentes por propietario; detalles en NOTIFICATIONS_AND_BILLING.md.
