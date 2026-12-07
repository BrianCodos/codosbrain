# Marfil — contrato de Atomic Design para agentes

Estado: 2026-12-03. Leer antes de modificar cualquier interfaz. Complementa `MARFIL_DESIGN_SYSTEM.md`; este documento prevalece para composición, escalamiento y comprobaciones. No cambia permisos de datos, servicios o despliegue.

## Dependencia permitida

`tokens → átomos → moléculas → organismos → plantillas → páginas`

Una capa superior puede usar cualquier capa inferior. Una inferior nunca importa una página, un store de dominio o la API. No mover archivos solo para que las carpetas coincidan con el diagrama: la propiedad y la dependencia son el contrato.

| Nivel | Implementación canónica | Responsabilidad |
|---|---|---|
| Fundamentos | `src/tokens.css`, `src/design-system.ts`, `tailwind.config.*` | Paleta, escala, contraste, dimensiones, movimiento y colores serializables del usuario |
| Átomos de interacción | `src/form-controls.tsx` — ActionControl, InputControl, SelectControl, TextareaControl | Semántica nativa, atributos, referencias y teclado; nunca llamadas API |
| Átomos visuales | `src/ui.tsx` — Button, Badge, Surface; `src/loading.tsx` — Skeleton | Variantes y estados visuales, sin datos de negocio |
| Moléculas | Field, NavItem, SectionHeader, EmptyState, Disclosure, MetricCard, ViewSwitcher | Combinan átomos; Field une etiqueta, ayuda y error por ID |
| Organismos | Table/TableFrame, MonthCalendar, PageToolbar, ChatComposer, NotificationCard/Center | Interacción reutilizable con datos y callbacks tipados |
| Plantillas | WorkspaceSplit, CardGrid, SectionTools, shell desktop/mobile, FormPage | Distribución, slot de herramientas, contenedores de scroll y adaptación |
| Páginas | Organizador, Finanzas, Calendario, Suscripciones, Violeta, Salud, Notas, Documentos y Configuración | Consultas, estado, validación de dominio y composición |

`ui.tsx` es el punto de importación visual existente. `form-controls.tsx` no depende de él: Button y NavItem componen ActionControl, no al revés. Los adaptadores `monymi/components/ui/{Input,Select,Button,Card,StatCard}` delegan en el sistema; no son otra biblioteca. Las vistas Violeta utilizan los mismos átomos y tokens aunque conserven clases heredadas.

## Decisión al desarrollar

1. Buscar primero el componente y sus consumidores con `rg`. Consultar `navigation.tsx` para alcance de la sección.
2. Reutilizar la composición existente. Si falta un estado, ampliar su contrato tipado antes de crear una variante local.
3. Extraer una molécula cuando hay comportamiento/semántica repetidos, no por el número de líneas. Los componentes de dominio pueden permanecer en su módulo.
4. Crear un token semántico solo cuando representa un papel compartido; no crear `--padding-pagina-x` para esconder una diferencia accidental.
5. Escribir y ejecutar una prueba del comportamiento que falla, implementar y verificar. Mantener IDs, referencias, eventos, envío de formularios y accesibilidad de los adaptadores.
6. Revisar escritorio y móvil, tema claro/oscuro, carga/vacío/error/contenido. No usar datos personales nuevos para fabricar estados de prueba.

## Reglas visuales y de interacción

- Fuente única `--font-body`. Texto, pesos y tamaños mediante tokens. Prohibido reintroducir una fuente específica en Finanzas.
- Escala de espacios: 2, 4, 6, 8, 10, 12, 16, 20, 24 y 32 px. Usar `--space-*`; geometría de gráficos, porcentajes, breakpoints e iconos puede ser específica del componente.
- Gutter de página `--page-gutter`; interior de Surface `--card-padding`; distancia entre paneles `--layout-gap`. El contenedor posee el espacio entre hijos; no sumar márgenes de ambos lados.
- Formulario: Field + control. Etiqueta visible y persistente; placeholder no sustituye la etiqueta. Preservar `aria-describedby` externo al añadir errores. Inputs y selects financieros tienen el mismo marco y altura.
- Button para acciones normales; NavItem para navegación; ActionControl solamente para controles especializados (celda de calendario, fila seleccionable, edición inline). Conservar `type="submit"` explícito en envíos; no cambiar silenciosamente el comportamiento de formularios heredados.
- Controles generales: 34 px, compactos 30 px; navegación lateral 32 px mediante `--navigation-height` (las etiquetas multilínea pueden crecer); móvil/táctil 44 px mediante tokens. Calendario denso tiene acciones auxiliares pequeñas y selección de celda completa: no extrapolar esa excepción a formularios o barras.
- Un h1 en la ruta del shell; páginas usan h2 y bloques h3. Números monetarios no son encabezados y usan dígitos tabulares. Alinear valores comparables a la derecha, no mezclar monedas.
- Table/TableFrame son el único renderizador tabular de la app. MonthCalendar es el único renderizador mensual y usa `calendar-grid.ts`.
- PageToolbar entrega acciones al slot SectionTools. Barra contextual de altura estable; su overflow se limita al slot, nunca al documento. No colocar un buscador fuera de la composición para corregir un recorte.
- Excepción autorizada: filtros de tipos de Calendario en SectionFilters encima del mes. En móvil forman una franja desplazable horizontalmente, conservando todos los filtros.
- App en 100dvh; contenido desplaza dentro de su panel. No ocultar contenido desbordado sin una vía de acceso. No fijar la altura de formularios al tamaño de una captura.
- Carga inicial: LoadingState. Refresco: conservar contenido y anunciar estado. Gráficos: ChartFrame de altura estable. Error: mensaje y recuperación; vacío: EmptyState. Nunca mostrar éxito antes de persistir.
- Diálogos: `<dialog>` nativo, nombre accesible, `showModal`, foco inicial seguro, Escape y retorno al disparador. No simular modal con un div superpuesto. El ciclo de vida de los seis diálogos existentes sigue en su organismo; no existe todavía un controlador único de modales.
- Estados de color incluyen texto/icono. Contraste mínimo del contrato: 4.5:1 texto, 3:1 límites de controles. Respetar reduced-motion y foco visible. No aplicar `transition:all` a nuevos layouts.

## Puertas de calidad

`npm run typecheck` · `npm test` · `npm run check:ui` · `npm run check:security` · `npm run build`.

`check:ui` rechaza controles HTML fuera del archivo de átomos, tokens semánticos desconocidos, colores literales fuera de tokens y tablas/meses duplicados; calcula contraste de ambos temas, incluido hover destructivo. `check:security` revisa rutas del repositorio, patrones de credenciales, HTML ejecutable e imports runtime de servidor en cliente. CI ejecuta ambos. Estos guards no certifican accesibilidad completa, seguridad ni calidad visual: registrar inspección real en `IMPLEMENTATION.md`.

## Escalamiento y deuda conocida

Las hojas heredadas `styles.css`, `monymi.css` y `pappy.css` aún contienen geometrías y resets. Migrarlas por corte de comportamiento, no mediante un reset masivo ni un segundo tema. No agregar overrides al final de una hoja para ganar especificidad: corregir la regla en el componente propietario. El bundle inicial grande y los diálogos con lifecycle distribuido quedan identificados en el informe de auditoría. No declarar migración visual total de estados no verificados.

## Accesos de navegación

`useNavigationShortcuts` es la fuente compartida de visitas y fijados en el shell, incluyendo móvil. `NavigationShortcuts` compone NavItem y Button; `PinView` se coloca junto a la ruta. Máximo tres frecuentes, excluyendo Conversación/Conversaciones: cantidad descendente, última visita para desempatar, clave de ruta estable al final. Se cuenta una entrada por transición de sección/página, no por render ni cambio de filtros. No usa IA ni envía historial a servidores. El registro v2 de localStorage empieza de cero porque v1 no tenía contadores. Hasta cinco vistas fijadas; se debe desfijar explícitamente antes de agregar una sexta. Los pines guardan sección/página, no formularios ni registros particulares. Preferencias propias de este navegador, sin sincronización entre dispositivos.

## Compartir, calendario familiar y notificaciones

- Presupuestos usa el organismo ShareLink tanto desde listado como desde detalle. Mantener montado el disparador mientras el diálogo está abierto y devolverle el foco al cerrar. El lector público es HTML sin controles de edición: totales, categorías y estado; nunca movimientos privados, cuentas ni adjuntos. Token aleatorio revocable, no-store, no-referrer y CSP restrictiva. En local el enlace solo funciona en ese equipo; no habilitar exposición de red para simular compartir.
- MonthCalendar admite dayFooter como slot de composición. FamilyCareBadge reutiliza ProfileAvatar y proyecta las asignaciones guardadas en Violeta, por mes. Foto de perfil si existe y respaldo visual local si falta; no guardar ese respaldo como identidad real. Reservar espacio para foto, eventos y botón crear, también en celdas pequeñas. No duplicar reglas ni calendarios familiares en cada vista.
- NotificationCenter comparte tarjetas, filtros, preferencias y acciones en tres variantes: dialog (campana superior), navigation (acceso lateral) y page (bandeja central). Los cambios emiten codos:data-changed para actualizar contadores entre instancias. El acceso lateral es NavItem; la campana compacta es Button.
- AgentCommands compone Surface, Field, InputControl, SelectControl y Button. Los enfoques y alias se resuelven en el servidor; no simular una búsqueda restringida solo cambiando el texto de la interfaz.

### Avisos y listas — 2026-12-03
- Notificaciones: resumen en PageToolbar contextual; panel global con cierre por fondo y retorno de foco. Mostrar contador cero y mantener página central distinta del panel. Ejemplos únicamente desde notification-preview.ts y los fixtures canónicos del calendario, con estado de presentación aislado.
- Notas: ViewSwitcher Tarjetas/Lista y Table canónica; reutilizar acciones de registro. No construir una segunda tabla para la vista de lista. Ajustar anchos con tokens, sin comprimir títulos ni solapar iconos.
- Presupuesto: título del registro en contenido debajo de la barra; acciones y selector de vistas permanecen en PageToolbar.

## Composición clínica

La sección visible familiar se llama Hijos (clave interna Pappy). Salud e Hijos componen el mismo ClinicalHistoryView; la persona es una propiedad explícita y la key reinicia borradores al cambiar de perfil. Info médica reutiliza Field/Surface; Historia usa Table y ViewSwitcher. Los contadores de avisos reutilizan Badge con geometría circular compacta. Contrato de privacidad y fuentes: HEALTH_RECORDS.md.

### Opciones del chat móvil — 2026-12-07
MobileHeader recibe el slot notifications con NotificationCenter canónico; no duplicar campana en mobile-search. ChatOptions es el organismo flotante del ChatComposer móvil: Button + dialog nativo, opciones por callbacks y sin llamadas API propias. Cierra antes de actuar, conserva el borrador y devuelve foco al disparador. Controles de comandos/Media/compactación permanecen en Chat para escritorio; en móvil se concentran en este menú. Usar tokens compartidos y mantener adjuntos seleccionados visibles fuera del menú.
