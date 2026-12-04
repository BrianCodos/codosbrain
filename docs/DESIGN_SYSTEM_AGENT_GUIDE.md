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
- Controles generales: 34 px, compactos 30 px; móvil/táctil 44 px mediante tokens. Calendario denso tiene acciones auxiliares pequeñas y selección de celda completa: no extrapolar esa excepción a formularios o barras.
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
