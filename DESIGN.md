# CodosBrain — referencia de diseño

**Sistema vigente:** [Marfil](docs/MARFIL_DESIGN_SYSTEM.md), aprobado e implementado el 30-11-2026. Sus reglas de paleta clara, jerarquía compacta, semántica y componentes prevalecen sobre las referencias históricas de este archivo. Los valores ejecutables se definen en `src/tokens.css`.

## Referencia original de Forma

Un espacio para tus mejores ideas. Claro, cercano y diseñado para avanzar.

## Principios
- Jerarquía clara, consistencia y accesibilidad.
- Usar tokens semánticos en todos los componentes.
- Una acción primaria por sección.

## Colores
| Token | Valor | Uso |
| --- | --- | --- |
| color.primary | #898be6 | Acento |
| color.background | #101310 | Fondo |
| color.surface | #1c211c | Tarjetas |
| color.text | #f6f4f4 | Texto principal |
| color.muted | #baabab | Texto secundario |
| color.border | #594a4a | Bordes |
| color.success | #99dbcb | Éxito |
| color.danger | #eab39f | Error |
| color.buttonHover | #ababed | Botón al pasar |
| color.buttonActive | #6c6ce0 | Botón presionado |
| color.buttonDisabled | #503f3f | Botón desactivado |
| color.buttonFocus | #898be6 | Foco del botón |
| color.navBackground | #1c211c | Fondo de navegación |
| color.navText | #baabab | Texto de navegación |
| color.navActive | #898be6 | Opción activa |
| color.buttonSecondaryBackground | #1c211c | Secundario · fondo |
| color.buttonSecondaryText | #f6f4f4 | Secundario · texto |
| color.buttonSecondaryBorder | #594a4a | Secundario · borde |
| color.buttonSecondaryHover | #3e2d2d | Secundario · hover |
| color.buttonSecondaryActive | #533737 | Secundario · presionado |
| color.buttonTertiaryText | #a7a8ec | Terciario · texto |
| color.buttonTertiaryHover | #3e2d2d | Terciario · hover |
| color.buttonTertiaryActive | #533737 | Terciario · presionado |
| color.navHover | #3e2d2d | Navegación · hover |

## Tipografía
- Texto: Lato; títulos: Google Sans.
- Cuerpo: 17px / 1.5, peso 400.
- Texto secundario: max(14px, 0.875 × cuerpo). Metadatos: max(12px, 0.75 × cuerpo).
- Títulos de tarjeta: max(20px, 1.25 × cuerpo); secciones: clamp(24px, 4cqw, headingSize). Titular principal: clamp(32px, 7cqw, displaySize).
- Pesos: 400 lectura, 500 etiquetas, 600 títulos y acciones, 700 énfasis. Fuentes locales con pesos reales 400/500/600/700.
- Limitar párrafos a 65 caracteres por línea. Tamaños basados en tokens absolutos, sin reducción acumulativa por anidación.

- Google Fonts: https://fonts.google.com/ (cargar las familias seleccionadas antes de usar estas variables).

## Texto destacado
- Tamaño display: 64px.
- Altura de línea display: 1.05.
- Espaciado de letras display: -1px.
- Tamaño de introducción: 20px.

## Imágenes
- Redondez de imagen: 16px.
- Proporción ancho / alto: 1.4.
- Punto focal vertical: 50%.
- Zoom: 1.
- Saturación de imagen: 100%.
- Brillo de imagen: 100%.
- Contraste de imagen: 100%.
- Blanco y negro: 0%.
- Oscurecer superposición: 40%.

## Efectos hover
- Elevación al pasar: 3px.
- Escala al pasar: 1.02.
- Duración de transición: 200ms.
- Sombra al pasar: 16px.

## Ruta de navegación
- Tamaño de la ruta: 14px.
- Separación de la ruta: 8px.

## Pills
- Borde de pills: 1px.
- Altura de pills: 40px.
- Espacio lateral de pills: 16px.
- Redondez de pills: 24px.
- Separación de pills: 6px.
- Texto de pills: 14px.
- Peso de pills: 500.

## Pestañas
- Redondez de pestañas: 12px.
- Espacio del panel: 20px.

## Acordeón
- Redondez del acordeón: 0px.
- Espacio del acordeón: 20px.

## Avisos
- Tamaño del icono: 34px.
- Redondez de avisos: 14px.
- Espacio de avisos: 19px.

## Estado vacío
- Redondez del estado vacío: 12px.
- Espacio del estado vacío: 20px.

## Paginación
- Separación entre páginas: 8px.
- Borde de paginación: 1px.
- Relleno de paginación: 1.
- Redondez de paginación: 12px.
- Tamaño de página: 36px.

## Tipografía
- Tamaño del texto: 17px.
- Tamaño de títulos: 47px.
- Grosor de títulos: 300.
- Altura de línea de títulos: 1.15.
- Grosor del texto: 400.
- Altura de línea: 1.5.
- Separación de letras: 0px.

## Espaciado
- Redondez global: 12px.
- Separación general: 8px.
- Espacio dentro de tarjetas: 24px.

## Bordes y sombras
- Redondez de tarjetas: 16px.
- Grosor de bordes: 1px.
- Suavidad de la sombra: 16px.

## Botones
- Altura: 44px.
- Espacio a los lados: 20px.
- Redondez: 10px.
- Tamaño del texto: 14px.
- Grosor del texto: 600.

## Formularios
- Altura de campos: 44px.
- Redondez de campos: 8px.
- Grosor del borde: 1px.
- Tamaño del texto: 14px.
- Separación entre campos: 16px.

## Navegación
- Desplazamiento al pasar: 3px.
- Escala al presionar: 0.98.
- Duración de animación: 200ms.
- Altura de opciones: 48px.
- Separación de opciones: 8px.
- Redondez de opciones: 10px.
- Ancho de barra vertical: 220px.

## Tablas
- Altura de filas: 56px.
- Espacio entre columnas: 16px.
- Tamaño del texto: 13px.
- Redondez de la tabla: 12px.
- Intensidad de filas alternas: 4%.

## Fondos y efectos
- Dirección del degradado: 135°.
- Intensidad del degradado: 18%.

## Alineación de texto
- Texto de pills: center.
- Texto general: auto.
- Títulos: auto.
- Texto destacado: auto.
- Texto de botones: auto.
- Navegación: auto.
- Etiquetas y campos: auto.
- Texto de tablas: auto.
- Texto de tarjetas: auto.
- Texto sobre imágenes: auto.
- Ruta de navegación: auto.
- Texto de pestañas: auto.
- Texto del acordeón: auto.
- Texto de avisos: auto.
- Texto del estado vacío: auto.
- Posición de la paginación: auto.
- Número dentro del botón: center.
- auto conserva la composición original. justify distribuye palabras en líneas completas; los textos de una línea no se estiran.

## Fondos
- Efecto: none. Segundo color: #e06c6c.
- Fondo: none.
- Comprobar contraste sobre los extremos del degradado.

## Tokens semánticos de botones
| Variante | Fondo | Texto | Borde | Hover | Presionado |
| --- | --- | --- | --- | --- | --- |
| primary | color.primary | color.on-primary | transparente | color.buttonHover | color.buttonActive |
| secondary | color.buttonSecondaryBackground | color.buttonSecondaryText | color.buttonSecondaryBorder | color.buttonSecondaryHover | color.buttonSecondaryActive |
| tertiary | transparente | color.buttonTertiaryText | transparente | color.buttonTertiaryHover | color.buttonTertiaryActive |
- primary: acción principal. secondary: alternativa. tertiary: acción de baja prioridad. danger: acción destructiva con confirmación cuando corresponda.
- Todas las variantes comparten tamaño, radio, tipografía, foco buttonFocus y estado disabled buttonDisabled. Desactivar interacción durante carga y conservar el nombre accesible.
- Verificar contraste del texto secundario y terciario en reposo, hover y presionado.

## Interacción de navegación
- Alineación inicial a la izquierda; navAlign permite personalizarla. Iconos vinculados a color.primary, con fondo de contraste color.on-primary.
- Hover: fondo color.navHover y translateX(navHoverOffset). Presionado: escala navActiveScale. Transición navDuration; respetar prefers-reduced-motion.
- Opción seleccionada: fondo color.navActive, texto con contraste automático y aria-current=page. Foco visible con color.buttonFocus.

## Reglas de componentes
- Paginación: paginationGap define la separación mínima entre páginas. paginationBorder: 0 sin borde, 1 con borde. paginationFill: 0 transparente, 1 superficie con página activa en acento. Sin relleno, conservar aria-current, subrayado y peso de la página activa.
- Pills: filtros con tokens pillHeight, pillPadding, pillRadius, pillGap, pillSize y pillWeight. Reposo: texto muted sobre fondo transparente; seleccionado: primary y on-primary; hover: buttonHover y contraste automático; foco: buttonFocus. Mantener roles tab y navegación por teclado.
- Botón primario: fondo color.primary y texto #151914. Secundario: tokens buttonSecondary. Terciario: fondo transparente y tokens buttonTertiary.
- Navegación: variantes horizontal, vertical y con buscador. Marcar la opción actual con aria-current. Usar navBackground, navText y navActive; el texto activo debe contrastar con navActive.
- Estados de botones: reposo primary; hover buttonHover; presionado buttonActive; foco buttonFocus; desactivado buttonDisabled. Usar texto de contraste automático y no depender únicamente del color.
- Imágenes: object-fit cover, punto focal vertical, proporción y filtros compartidos. Conservar textos alternativos y revisar contraste de los textos superpuestos. Los archivos se gestionan por separado.
- Display: usar displaySize, displayLine y displayTracking para titulares destacados; leadSize para introducciones. Reducir el tamaño en móvil.
- Hover: combinar elevación, escala y sombra con hoverDuration; desactivar movimiento con prefers-reduced-motion. No animar botones desactivados o cargando.
- Componentes web: pestañas con roles tab y tabpanel y navegación con flechas; acordeones con details/summary; avisos con texto e iconos; paginación con aria-current.
- Formularios: etiquetas visibles, validación y ayuda textual. No usar solo color para errores.
- Tablas: encabezados semánticos, filas alternas y desplazamiento horizontal en pantallas estrechas.
- Redondez global: globalRadius establece una base común. Al ajustarla se sincronizan los radios de todos los componentes; cada radio específico puede ajustarse después de forma independiente.
- Tarjetas: padding, bordes, radio y sombra del sistema.
- Foco: contorno visible de 3px con color.buttonFocus. Desactivado: bloquear interacción y conservar texto legible.

## Accesibilidad
- Contraste texto/fondo: 17.07:1.
- Contraste texto/superficie: 14.93:1.
- Contraste botón primario: 5.84:1.
- Revisar todas las combinaciones; objetivo 4.5:1 para texto normal.
- Objetivo táctil recomendado: 44px. Revisar botones o campos si su altura es menor.
- Navegación por teclado y respeto de prefers-reduced-motion.

## Variables CSS
```css
:root {
  --pill-align: center;
  --body-align: inherit;
  --heading-align: inherit;
  --display-align: inherit;
  --button-align: inherit;
  --nav-align: inherit;
  --form-align: inherit;
  --table-align: inherit;
  --card-align: inherit;
  --image-align: inherit;
  --breadcrumb-align: inherit;
  --tabs-align: inherit;
  --accordion-align: inherit;
  --alert-align: inherit;
  --empty-align: inherit;
  --pagination-align: inherit;
  --pagination-number-align: center;
  --color-primary: #898be6;
  --color-background: #101310;
  --color-surface: #1c211c;
  --color-text: #f6f4f4;
  --color-muted: #baabab;
  --color-border: #594a4a;
  --color-success: #99dbcb;
  --color-danger: #eab39f;
  --color-buttonHover: #ababed;
  --color-buttonActive: #6c6ce0;
  --color-buttonDisabled: #503f3f;
  --color-buttonFocus: #898be6;
  --color-navBackground: #1c211c;
  --color-navText: #baabab;
  --color-navActive: #898be6;
  --color-buttonSecondaryBackground: #1c211c;
  --color-buttonSecondaryText: #f6f4f4;
  --color-buttonSecondaryBorder: #594a4a;
  --color-buttonSecondaryHover: #3e2d2d;
  --color-buttonSecondaryActive: #533737;
  --color-buttonTertiaryText: #a7a8ec;
  --color-buttonTertiaryHover: #3e2d2d;
  --color-buttonTertiaryActive: #533737;
  --color-navHover: #3e2d2d;
  --color-on-primary: #151914;
  --font-body: 'Lato', sans-serif;
  --font-heading: 'Google Sans', sans-serif;
  --display-size: 64px;
  --display-line: 1.05;
  --display-tracking: -1px;
  --lead-size: 20px;
  --image-radius: 16px;
  --image-ratio: 1.4;
  --image-position: 50%;
  --image-zoom: 1;
  --image-saturation: 100%;
  --image-brightness: 100%;
  --image-contrast: 100%;
  --image-gray: 0%;
  --image-overlay: 40%;
  --hover-lift: 3px;
  --hover-scale: 1.02;
  --hover-duration: 200ms;
  --hover-shadow: 16px;
  --breadcrumb-size: 14px;
  --breadcrumb-gap: 8px;
  --pill-border: 1px;
  --pill-height: 40px;
  --pill-padding: 16px;
  --pill-radius: 24px;
  --pill-gap: 6px;
  --pill-size: 14px;
  --pill-weight: 500;
  --tabs-radius: 12px;
  --tabs-padding: 20px;
  --accordion-radius: 0px;
  --accordion-padding: 20px;
  --alert-icon-size: 34px;
  --alert-radius: 14px;
  --alert-padding: 19px;
  --empty-radius: 12px;
  --empty-padding: 20px;
  --pagination-gap: 8px;
  --pagination-border: 1px;
  --pagination-fill: 1;
  --pagination-radius: 12px;
  --pagination-size: 36px;
  --size: 17px;
  --heading-size: 47px;
  --heading-weight: 300;
  --heading-line-height: 1.15;
  --weight: 400;
  --line-height: 1.5;
  --letter-spacing: 0px;
  --global-radius: 12px;
  --spacing: 8px;
  --card-padding: 24px;
  --radius: 16px;
  --border-width: 1px;
  --shadow: 16px;
  --button-height: 44px;
  --button-padding: 20px;
  --button-radius: 10px;
  --button-size: 14px;
  --button-weight: 600;
  --input-height: 44px;
  --input-radius: 8px;
  --input-border: 1px;
  --input-size: 14px;
  --form-gap: 16px;
  --nav-hover-offset: 3px;
  --nav-active-scale: 0.98;
  --nav-duration: 200ms;
  --nav-height: 48px;
  --nav-gap: 8px;
  --nav-radius: 10px;
  --nav-width: 220px;
  --row-height: 56px;
  --cell-padding: 16px;
  --table-size: 13px;
  --table-radius: 12px;
  --stripe: 4%;
  --gradient-angle: 135deg;
  --gradient-strength: 18%;
  --background-effect: none;
  --card-shadow: 0 8px 32px #00000026;
}
```

## Refinamiento de UI de CodosBrain — 2026-10-20

Aplicación de los tokens anteriores al producto local; esta sección precisa la composición sin sustituir la paleta de Brian.

- Jerarquía: sección como etiqueta superior, subsección como título y descripción breve por área. Inicio usa «Tu espacio personal». Breadcrumb semántico con página actual.
- Navegación: iconos SVG locales decorativos, texto accesible y selección en fondo tenue con acento violeta. Barra primaria de 220 px y contextual de 190 px en escritorio amplio; barras con scroll propio. Contextual horizontal hasta 1000 px y navegación principal en cuadrícula hasta 700 px.
- Contenido: chat central, tarjetas de resumen con acciones secundarias y cifras tabulares; estados de carga sin contadores falsos de cero. Formularios financieros delimitados, filtros agrupados y totales con mayor jerarquía.
- Accesibilidad: enlace «Saltar al contenido», destino de foco en main, controles de al menos 44 px, foco visible y respeto por movimiento reducido. El comportamiento de foco real y contraste renderizado requiere validación en navegador.
- Sin fuentes remotas ni dependencias nuevas. Se mantienen avisos de modalidad local, ausencia de IA y límites de seguridad.
- Verificación visual pendiente: no se abrió navegador debido a la restricción vigente en AGENTS.md. Los puntos anteriores describen implementación, no aceptación visual certificada.

## UI financiera basada en Monymi — 2026-10-20

Esta actualización reemplaza la composición financiera anterior de formularios continuos. Conserva los colores y fuentes de CodosBrain.

- Segunda barra con módulos financieros y lista de presupuestos; presupuesto activo como centro del contenido.
- Cabecera compacta, métricas Asignado/Ejecutado/Disponible/Categorizado, barra de progreso y acciones Gasto/Categoría/Grupo.
- Vistas Card, Tabla, Gráfica e Historial; grupos plegables y tarjetas de categorías con ejecución y acciones contextuales.
- Formularios como páginas de acción con retorno. Cuentas, deudas e inversiones en tarjetas; resumen financiero con presupuesto y próximos pagos; calendario mensual con agenda.
- Acento violeta para selección/progreso, éxito para completadas, cifras tabulares, radios 10–16 px y controles ≥44 px. Detalles de implementación en src/finance.css.
- Confirmación de archivo en dialog nativo: foco en Cancelar, cierre con Escape, sin ejecutar archivo al abrir/cancelar.
- Composición de escritorio revisada en navegador real; captura en .test-data/monymi-ui-final-desktop.png. Responsive implementado, viewport móvil pendiente de prueba visual.

### Encabezado compartido — 2026-11-26

El título de cada vista se integra en la ruta de la barra superior: h1 de 17 px, peso 600 y sin márgenes. La sección es contexto secundario; se evita repetir eyebrow, título grande y descripción encima del contenido. Las acciones globales se alinean en la misma barra; las acciones propias de una vista se sitúan junto al elemento que controlan (Crear evento junto al mes). Los títulos internos de tarjetas/entidades mantienen su jerarquía. Los avisos permanentes de desarrollo se consultan en Preferencias, no ocupan una franja en cada vista.

### Monymi original con tema CodosBrain — 2026-11-26

Los componentes de src/monymi conservan la distribución, iconos, tablas, grupos y vistas de Monymi. src/monymi.css y tailwind.config.cjs aplican exclusivamente en .monymi-app la paleta de CodosBrain, sin cargar CDN ni reemplazar estilos de otras secciones. La barra primaria móvil pasa a desplazamiento horizontal. Se verificaron escritorio y móvil; sin desbordamiento horizontal global. El total ejecutado se rotula como tal porque incluye categorías completadas; los gastos reales permanecen en el historial.

### Tipos de agenda — 2026-11-26

El color representa el tipo, nunca el proveedor: Evento violeta #a7a8ed; Recordatorio ámbar #e3c16f; Cita médica menta #83d4bc; Pago de factura coral #ef9d8f; Reunión azul #8ebdf0. El catálogo único vive en shared/event-types.ts. Acompañar el color con etiqueta textual. El origen (CodosBrain, Google o futuro bot) se expresa como metadato neutral. Los ejemplos se rotulan Demo y permanecen separados de información real.

## Presupuestos: índice y detalle
La opción contextual Presupuestos abre una tabla, no un presupuesto preseleccionado. Toolbar con búsqueda y Nuevo presupuesto, nombre como botón de apertura y retorno explícito desde detalle. Tokens existentes de superficie/acento/texto, cifras tabulares, overflow horizontal para tablas. Separar gastos registrados de ejecutado y disponible; procedencia y periodo local visibles en los importados. Mantener título compacto del breadcrumb.

## Navegación y herramientas del detalle
Breadcrumb global interactivo: Personal / sección / página / detalle. Flecha al nivel superior junto a la ruta. Acciones y selector de vistas junto al título del presupuesto cuando caben; responsive con salto de fila. Crear presupuesto se ofrece en índice. Controles de solo icono con proporción 1:1; etiquetas textuales conservan ancho natural. No recortar indicadores de foco en títulos de grupos.

## Organización del espacio personal
Mi espacio es el resumen transversal; Conversación, Comandos y Actividad son sus páginas contextuales. Configuración reúne General, Mi cerebro (AGENT.md del bot), Privacidad y Almacenamiento. Recordatorios incorpora Pago de facturas como agenda de vencimientos. Color de tipo y etiqueta deben acompañar los eventos independientemente de su origen. La demo siempre se identifica y nunca alimenta indicadores reales.

## Calendario como colección filtrable
Calendario es el nombre de sección. La opción Calendario reúne todos los tipos; Agenda, Pago de facturas, Mis eventos y Archivados delimitan contenido. Cada colección permite Tabla o Calendario. Google Calendar es una integración dentro de Configuración contextual. Usar Nuevo pago/Guardar pago para vencimientos de facturas y Crear evento/Guardar evento para los demás. Tabla con indicador de tipo y procedencia explícita, sin tarjetas grandes para cada fila.

## Conversación lateral
Mi espacio contiene el resumen. Comandos y Actividad viven en Configuración. Conversación es un panel derecho global, abierto desde topbar o resumen, con cierre explícito, historial y borrador conservados entre vistas. En escritorio amplio reserva espacio junto al contenido.

Barra superior: acceso de conversación mediante icono 18px en botón cuadrado 36px al extremo derecho. Panel de chat con historial desplazable y acciones/compositor anclados al fondo; no desplazar todo el panel.

Panel derecho: transición coordinada de 260ms con el contenido, sin movimiento al preferir animación reducida. Menú principal sin Memoria ni textos de funciones futuras; Memoria vive en Configuración. Resumen financiero organizado por cuentas/deuda/inversiones con moneda explícita, plan de gasto seleccionable, vencimientos y movimientos recientes.

## Acciones de subsección y tablas — 2026-11-26
PageToolbar unifica la primera fila bajo breadcrumb, con contexto breve y acciones. Sin títulos promocionales ni párrafos repetidos; formularios con Volver en la barra. Acciones móviles ajustan en líneas, sin botonera fija duplicada. Table unifica las colecciones planas con columnas equilibradas, filtros y acciones; tablas editables agrupadas conservan su estructura especializada. Ocultar etiquetas de importación en listas no elimina la procedencia almacenada.
