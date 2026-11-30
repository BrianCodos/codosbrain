# Auditoría UI · CodosBrain

Fecha: 26-11-2026. Alcance: aplicación local en 127.0.0.1:3030; revisión de código, semántica, contraste de tokens y navegador real. Se aplicaron correcciones, no solo recomendaciones. No se importaron datos, no se desplegó ni se conectaron servicios externos.

## Resultado

La app comparte ahora una base de tokens y componentes entre el shell, las vistas personales, Recordatorios y los componentes financieros adaptados. Se retiraron los contornos persistentes de selección. La primera tarjeta demo de factura pasó de aproximadamente 191 a 138 px de altura en el viewport de escritorio observado; notas cerradas sin reserva de contenido. El evento médico pasó a una fecha con rango horario, conservando ubicación y notas.

## Hallazgos y correcciones

| Hallazgo | Impacto | Cambio aplicado |
| --- | --- | --- |
| Márgenes acumulados y summary de 44 px en tarjetas de escritorio | Agenda larga con espacio vacío | ReminderCard + Disclosure común, padding 12/16, notas bajo demanda; 44 px táctil |
| Borde violeta principal y sombra interior contextual | Selección visual ruidosa | NavItem, fondo tenue y texto activo; sin stroke persistente |
| Paletas distintas y blancos sobre violeta financiero | Contraste y estados inconsistentes | Tokens únicos, texto oscuro en botones de marca, adaptadores financieros |
| Verde renombrado a violeta para estados de éxito | Confusión entre marca y confirmación | Badge de éxito menta, estados semánticos; alias emerald solo para compatibilidad de marca |
| H1 adicional en finanzas, métricas y presupuesto | Jerarquía de documento incorrecta | H1 del shell, h2 internos, métricas como párrafos |
| Error visible sin relación al input/select | Información de error incompleta para tecnología de asistencia | aria-invalid y aria-describedby con id de error, conservando ayuda previa |
| Botones de iconos y buscadores sin nombre | Navegación ambigua | Nombres en opciones, grupos, categorías, filtros, historial y archivados; aria-expanded/pressed |
| Importe editable solo por clic | Acceso por teclado incompleto | Enter/Espacio, Escape, foco de retorno y nombre accesible |
| Botones, cards y cabeceras financieras con reglas aisladas | Duplicación y dificultad de crecimiento | Delegación a Button, Surface, Badge y SectionHeader comunes |
| Texto blanco sobre colores pastel de grupos | Bajo contraste en etiquetas | Elección de blanco/negro según luminancia del fondo |
| Cifras cortadas o partidas en tabla de categorías | Lectura financiera difícil | Anchos mínimos y cifras sin salto; scroll dentro de la tabla |
| Formulario de gasto expandido al abrir Movimientos | Consulta desplazada hacia abajo | Formulario plegado hasta solicitarlo |
| Tres filas de navegación financiera en móvil | Poco espacio para contenido | Se oculta lista redundante de presupuestos; acceso por índice, navegación contextual compacta |
| Agenda con scroll interno en móvil | Doble desplazamiento | Una columna y scroll natural de página |

## Inventario recorrido

Las 25 vistas principales se abrieron en navegador a ~1522 px y 390 px. Se inspeccionaron su estructura accesible, encabezado, controles visibles, alertas y ancho del documento; las capturas se revisaron por familias de composición. No se simuló una revisión visual mediante tests de componentes.

| Área | Vistas |
| --- | --- |
| Mi espacio | Resumen, Actividad |
| Mi cerebro | Conversación, Comandos |
| Mis finanzas | Resumen, Presupuestos, Movimientos, Cuentas, Deudas, Calendario de pagos, Inversiones, Archivados |
| Recordatorios | Calendario, Agenda, Mis eventos, Google Calendar, Archivados |
| Memoria | Todas, Crear, Procedencia |
| Documentos | Biblioteca, Capacidades |
| Preferencias | General, Privacidad, Almacenamiento |

Revisión adicional: detalle de presupuesto y vistas Card/Tabla/Gráfica/Historial; editor de importe con teclado; formulario de memoria; notas de eventos abiertas y cerradas; formulario/configuración de Google sin guardar credenciales. Anchos adicionales: 320 px para agenda y detalle financiero, 1024 px para agenda. Las vistas principales recorridas no presentaron desbordamiento horizontal global. Las tablas densas conservan scroll horizontal local deliberado.

La evidencia estructurada incluye hallazgos iniciales y verificaciones posteriores: `.test-data/ui-audit-browser.json`. Las entradas marcadas «final» sustituyen las mediciones iniciales de los controles corregidos. Captura final: `.test-data/ui-audit-calendar.jpg`.

## Contraste y semántica

18 pares de tokens pasan el script `scripts/check-ui-contrast.mjs`: texto normal ≥4,5:1 y límites/foco relevantes ≥3:1. Ejemplos: texto sobre superficie 14,93:1; metadatos 7,65:1; botón primario 5,84:1; borde de campo 3,27:1. Los cinco tipos de agenda sobre su fondo tintado están entre 5,90:1 y 7,27:1.

Color, tipo, origen y estado son dimensiones independientes. Se conserva la etiqueta visible de cada tipo y el carácter ficticio de la demo. El contorno de foco con teclado se mantiene por accesibilidad; se eliminó el contorno decorativo persistente de selección.

Referencias: [contraste de texto W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [contraste no textual W3C](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html), [foco visible W3C](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html).

## Validación y límites

- TDD por cortes: fallo observado para relación de errores, jerarquía, fecha compacta, estado ocupado, nombres del presupuesto, acceso al importe y texto de contraste; implementación y verificación verde. Logs RED en `.test-data/ui-*-red.txt`.
- Pruebas completas, typecheck, build y comprobación de contraste: resultados finales en IMPLEMENTATION.md y `.test-data/ui-audit-tests.txt` / `ui-audit-build.txt`.
- Navegación, filtros, disclosures y cancelación de editor comprobados en navegador real, sin guardar registros reales durante esta auditoría.
- Auditoría de UI, no certificación WCAG integral. No se probaron lectores de pantalla externos, todos los navegadores, cada combinación posible de datos ni todos los diálogos de escritura con persistencia real. Hay tests locales de fallo/guardado con datos sintéticos.
- Los componentes especializados importados conservan parte de su composición y etiquetas densas. La base está conectada; no se declara migración completa de cada elemento a una única abstracción.
- Sigue el aviso de bundle JS mayor de 500 kB en build. Es una oportunidad de dividir carga por sección; no bloquea la app local.
- Google Calendar sigue pendiente de credenciales OAuth del usuario y consentimiento real. El bot/IA, documentos completos, notificaciones y funciones señaladas como futuras no se presentan como implementadas por este trabajo.
