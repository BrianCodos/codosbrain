# Estado de implementación

Edición pública del registro técnico. El historial detallado anterior, que incluye cifras personales de importaciones y pruebas, se conserva únicamente en data/pre-publication/IMPLEMENTATION.md, excluido de Git.

## Funcionalidad local

- Finanzas: presupuestos, movimientos, cuentas, deudas, obligaciones, inversiones y archivados; adaptación local de Monymi.
- Agenda y recordatorios, memoria editable con procedencia, información y documentos.
- Sistema Marfil compartido, navegación contextual, tablas y calendario reutilizables, temas claro y oscuro.
- Configuración de Google Calendar, Gmail/Gemini y Telegram. Requiere credenciales y autorización explícita para servicios externos. Telegram solo configura y verifica: no recibe ni envía mensajes.
- Pappy: perfiles, calendario de cuidado, salud, comidas y recetas manuales, recordatorios, documentos/PDF, acuerdos/anexos, contactos y archivo recuperable. Sin chat de Pappy, Firebase ni sincronización remota. Ver [alcance](docs/PAPPY_INTEGRATION.md).

## Validación del 2026-11-30

- 111 pruebas automáticas aprobadas, typecheck, build y check:ui correctos antes de preparar la publicación.
- TDD de Pappy por cortes: almacén inexistente, API 404, navegación ausente, aislamiento de rutas, reintentos y conflictos, recordatorios vacíos y calendario compartido; fallos observados y corregidos antes de los resultados verdes.
- Navegador real local con base sintética separada: creación de perfil, recordatorio persistente, cita/medicamento, asignación de responsable, acuerdo/anexo, visor PDF y archivo/restauración. Revisión clara/oscura y móvil sin overflow horizontal. El visor inicial por iframe fue sustituido por PDF.js tras detectar que no mostraba el documento.
- Servidor normal restaurado en 127.0.0.1:3030, con base habitual sin fixtures Pappy. No se migraron datos de producción.
- Persiste aviso de tamaño del chunk principal de Vite; Pappy y PDF se cargan bajo demanda.

## Límites

App local sin autenticación productiva ni aislamiento multiusuario certificado. No publicar el servidor, crear túneles ni tratar la selección de responsable como verificación de identidad. No hay paridad total con los servicios de nube originales. Los festivos heredados de Pappy cubren Colombia 2026. Los adjuntos son locales, con límites de tamaño; no se verificaron todos los PDF protegidos.

## Preparación del repositorio público

Se excluyen bases, adjuntos, credenciales, contexto personal de agentes e importadores históricos con importes privados. La documentación pública no contiene los totales personales; los fixtures de inversiones usan cantidades sintéticas. Esta subida de código no despliega ni activa servicios externos.

Tras sustituir los fixtures: npm test vuelve a pasar 111/111, con compilación TypeScript y pruebas HTTP locales. Registro privado de ejecución: .test-data/publication-tests.log. No se modificó el funcionamiento de la aplicación durante esta preparación.

## 2026-11-30 — Deudas con condiciones, lectura local y calendario unificado

Solicitud: ejemplo de deuda completo y lectura de archivos; Calendario de pagos fuera de Finanzas; mes fijo al desplazar agenda; acciones/vistas en barra superior.

Implementado:
- DebtWorkspace con selector de crédito, resumen, plan de 24 cuotas del ejemplo e historial de abonos; creación manual/importada con acreedor, concepto, capital, tipo, plazo, tasa efectiva mensual, seguro/cargos, fechas, referencia y notas. Fixture separado de SQLite y del libro personal, sin etiquetas visibles por autorización vigente.
- Modelo compartido BigInt de cuota fija y saldo, redondeo al peso, última cuota ajustada y fechas mensuales válidas. Backend valida condiciones y procedencia; conserva deudas previas, reintentos idempotentes y rechaza reutilizar el mismo archivo para otra deuda.
- PDF.js local (dependencia ya existente), TXT, SHA-256, vista del texto y formulario de revisión. PDF/TXT hasta 10 MB; máximo 50 páginas y 500.000 caracteres. Campos ausentes, duplicados o ambiguos quedan vacíos. Archivo completo/texto no persisten; nombre/hash sí. Sin OCR ni envío a servicios externos.
- Calendario de pagos movido a Calendario; accesos de Inicio y Resumen redirigen allí, preservando facturas/obligaciones. PageToolbar incorpora filtros y ViewSwitcher reutilizable. Tabla/Calendario, creación, actualización y tipos en barra superior. Obligaciones ofrece también vista Tabla expandida. Regla añadida a AGENTS.md.
- Agenda lateral de escritorio con scroll independiente, mes adaptable a altura y comportamiento apilado en móvil. En pantallas bajas, contador adicional en lugar de etiquetas cortadas.

Verificación real:
- TDD observado rojo→verde: vistas fuera de toolbar, destino de navegación, módulos de términos/importación/workspace inexistentes y rechazo de archivo duplicado. Corregida expectativa aritmética inicial de prueba: con capital 1000, 1 % y 3 meses, redondeo por periodo permite cuota base 340 (intereses 10, 7 y 3), más 5 de cargos.
- Suite completa: 116/116. Extracción de PDF binario real tests/fixtures/credit-letter.pdf con PDF.js y texto esperado; TXT real y hash; guardado en SQLite temporal, cierre/reapertura y conservación de condiciones/procedencia. Sin escrituras de prueba en base personal.
- typecheck PASS; check:ui PASS (78 TSX, contrastes claros/oscuros, renderer único de tablas y grilla mensual); build PASS. Advertencia preexistente de chunk principal >500 kB (~1,08 MB, 309 kB gzip). Tras ajuste final de calendario: 6/6 pruebas específicas verdes, build/typecheck/check:ui repetidos correctamente.
- Navegador real: deuda visible en claro y oscuro, 24 filas de cuotas, formulario de importación, navegación Calendario→Pagos→Obligaciones→Tabla, versión móvil de 390×844 y viewport restaurado. Agenda cambió scrollTop de 0 a 1385,6 mientras el mes conservó top=182. Sin errores de consola observados. Revisión final de cuadrícula compacta a 1280×720.
- Límite de verificación: el selector filechooser del navegador integrado se interrumpió/expiró y no completó la carga. La lectura real PDF/TXT y persistencia se comprobaron mediante integración local, no se presentan como una carga completa verificada en navegador. Formulario de revisión y error/reintento probados con componentes.
- Reiniciado exclusivamente CodosBrain; proceso final 32568, arranque nativo strip-types correcto, 127.0.0.1:3030. No despliegue/push ni cambios a otros proyectos.

Límites funcionales: modelo de tasa mensual constante y cuotas en COP enteros; no OCR, tasas variables, mora ni interés diario. Historial existente registra abonos de capital; no marca cuotas como pagadas ni recalcula el plan original por anticipos. docs/DEBTS.md contiene convenciones y alcance.

## 2026-11-30 — Tarjetas, suscripciones por archivo, memoria y refinamiento visual

Implementado:
- Mis finanzas → Mis tarjetas: tabla y formulario de metadatos, últimos cuatro dígitos, banco/red/tipo, cuenta y días de corte/pago. Validación de referencias propias, campos permitidos, versiones e idempotencia. Suscripciones elige la tarjeta y la muestra en tabla.
- Importar archivo en Suscripciones: lectura local PDF/TXT, revisión del texto, acción explícita Analizar con Gemini, borradores con evidencia y guardado individual mediante formulario. Campos desconocidos quedan vacíos; origen/hash conservados y prevención de duplicado archivo+servicio. Reutiliza configuración y límite diario del proveedor; sin activar Gmail ni efectuar pagos.
- Chat: compactación extractiva local automática en documentos persistentes SQLite, lotes de ocho mensajes, originales conservados, reintentos sin duplicación y transacción compartida con el mensaje. Historial anterior incorporado. Consulta /memoria tema; búsqueda, corrección y descarga Markdown en Configuración → Memoria. Las correcciones cierran el lote para no ser sobrescritas. Vistas Conversaciones/Manuales/Crear/Procedencia en PageToolbar; contador de inicio incluye documentos.
- Personalidad editable y persistente en Configuración → Bot. Es configuración para el motor conversacional futuro; no habilita recepción Telegram ni convierte el chat de comandos en un modelo conversacional.
- Nombre visible Violeta conservando claves/rutas/datos Pappy. Eliminado control de plegar menú principal, contextual y pantalla completa conservados. Chips del chat más pequeños. Cuentas con identidad visual e iconos, deudas en tabla por defecto y detalle compacto al abrir.

Verificación real:
- TDD: rojo observado para tarjetas (operación inexistente), memoria (store inexistente), importador Gemini (módulo inexistente), importación UI (módulo inexistente) y tabla de deudas (tabla ausente); verde tras implementación. Pruebas históricas actualizadas para la retirada del botón principal y nueva respuesta del chat.
- Suite final: **122/122 pruebas**, incluidas persistencia tras reinicio, versiones, transacciones existentes, referencias de tarjeta, duplicados, lotes limitados, HTTP/CSRF, Markdown y proveedor sin configurar sin consumir cuota. Transporte de Gemini controlado en tests; no es evidencia de llamada real.
- `npm run typecheck`, `npm run build`, `npm run check:ui`: correctos. Permanece aviso previo de bundle principal >500 kB (aprox. 1.095 MB /312 kB gzip). No nuevas dependencias.
- Navegador real 127.0.0.1:3030: verificados Mis tarjetas/formulario, selector de tarjeta en suscripción, panel de importación PDF/TXT, cuentas visuales, tabla→detalle de deuda, memoria→procedencia/editor y personalidad en Bot. Corregidos apertura de tarjeta que disparaba validación y botón de memoria que partía su texto. Revisión final clara/oscura sin errores de consola; tema claro restaurado. Formulario a viewport390px sin desbordamiento horizontal del documento (379px); viewport restaurado.
- Consulta real `/memoria hola` desde el chat devolvió el resumen existente y su archivo Markdown. No se insertaron tarjetas, suscripciones ni hechos financieros de prueba en la base personal. La consulta quedó en el historial como comando.
- Selector nativo de archivo no ejercitado de extremo a extremo por limitación previa de automatización; lectura binaria PDF/TXT y flujo de revisión cubiertos por pruebas locales. No se envió archivo personal ni se efectuó llamada facturable a Gemini. Sin credenciales/archivo explícito para probar proveedor real.
- Reiniciado exclusivamente CodosBrain, servidor en127.0.0.1:3030 (PID37244 al terminar). Sin push, despliegue remoto ni modificaciones de proyectos externos.

Alcance detallado: docs/CHAT_MEMORY_AND_CARDS.md. Los documentos de memoria son registros exportables de SQLite, no archivos sueltos vigilados en el disco; la compactación es extractiva, no resumen semántico por IA.

## 2026-11-30 — Inicio como dashboard y cabecera limpia

Brian pidió retirar «Servidor local» de la cabecera y reimaginar Mi espacio → Resumen como un inicio ordenado. Se retiró el indicador global y se sustituyó el chat central por un dashboard con cuatro indicadores, presupuesto seleccionable, próximos eventos, movimientos recientes, pagos, memoria e información de apps. El chat continúa accesible desde la barra superior y el panel lateral.

Composición reusable DashboardPanel sobre Surface/Button; MoneyMetric conserva ocultación del saldo. Todos los estilos nuevos usan tokens semánticos compartidos. Los importes de cuentas conservan centavos con BigInt; el presupuesto usa importes persistentes, no cifras inventadas. Agenda y pagos usan los ejemplos compartidos ya autorizados, separados entre citas y facturas para evitar repetir filas. Las lecturas de agenda e información se resuelven independientemente y muestran fallo sin inventar estados de conexión. No se cambiaron datos personales ni endpoints del servidor.

Validación: test de comportamiento del dashboard primero rojo por ausencia del panel Actividad reciente y luego verde; cobertura de importes, información por revisar, apertura de chat y acceso a memoria. Suite completa **123/123**. Typecheck, build y check:ui correctos. Build mantiene aviso previo de bundle principal >500 kB. Navegador real: cabecera sin indicador, dashboard claro/oscuro, presupuesto compacto con progreso semántico, chat lateral y navegación a Memoria verificados. Viewport390px sin desbordamiento del documento (375px); tamaño y tema claro restaurados. Consola sin errores. Pestaña final en Mi espacio → Resumen. Sin reinicio del servidor, despliegue ni push.

### Preparación de actualización de GitHub — 2026-11-30
Actualización solicitada por Brian. Repositorio existente público; revisión de 57 archivos de código/documentación/pruebas sin bases, adjuntos personales ni secretos. El fixture del dashboard usa saldo sintético antes de publicarse; prueba específica aprobada tras el cambio. Validaciones funcionales previas: 123/123, typecheck, build, check:ui y navegador. No se modifica la visibilidad del repositorio ni se despliega la app.
