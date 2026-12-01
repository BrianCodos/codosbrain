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

## 2026-11-30 — Primera fase de preparación de producción

Brian pidió comenzar el acondicionamiento para producción y conocer el stack. Se conserva React/TypeScript/Vite, Node/Express y SQLite para una instalación privada de una sola instancia y propietario. No se creó alojamiento, no se expuso el servidor a la red y no se ejecutó push en esta fase.

Implementado acceso opcional en local y obligatorio en modo producción: contraseña con scrypt y salt aleatorio, CLI interactiva de entrada oculta, sesiones SQLite con identificador almacenado como hash, expiración absoluta de ocho horas, revocación al salir y al cambiar credenciales, CSRF por sesión y límite persistente de diez intentos cada quince minutos. Cookie Secure/HttpOnly/SameSite=Lax/__Host en HTTPS. Las rutas de datos y configuración quedan protegidas cuando el acceso está activado. La pantalla de login y el cierre de sesión reutilizan Surface/Button y tokens, sin contraseñas por defecto ni cambios en datos financieros.

`runtimeConfig` valida antes de abrir la base: origen HTTPS, hash, ruta de datos y modo; producción rechaza Vite dev y el arranque estático requiere build. La configuración local conserva 127.0.0.1. Añadidos `/health` como liveness y workflow GitHub de typecheck/tests/check:ui/build/smoke; no se ha ejecutado en GitHub. Documentación de parámetros, topología y pendientes en docs/PRODUCTION.md. La ruta CODOS_DB no acredita por sí sola que exista un volumen persistente en el alojamiento.

TDD observado: runtime y almacén de acceso fallaron primero por ausencia de módulo; prueba HTTP falló con 200 en vez de 401; UI falló por ausencia del componente. Tras implementación, las pruebas correspondientes pasaron. El primer smoke detectó una expectativa obsoleta (faltaba chatMemoryCount en el estado vacío); se actualizó y pasó. La prueba UI necesitó cambiar una aserción que intentaba imprimir un nodo DOM completo durante waitFor; el runner anterior agotaba el tiempo, no era evidencia de éxito.

Validación final: suite completa **128/128**, typecheck, build y check:ui correctos. Smoke real local pasó en modo estático y dev, incluyendo persistencia tras reinicio y mutaciones financieras idempotentes. Pruebas de origen HTTPS sintético cubren cookies Secure, Host/Origin, rechazo de cabeceras reenviadas, variantes de mayúsculas de ruta, CSRF entre sesiones, logout, expiración y rate limit; no prueban TLS real. Bundle principal mantiene aviso previo >500 kB (aprox. 1.103 MB /314 kB gzip).

Navegador real en 127.0.0.1:3030 con base temporal aislada: login claro, contraseña incorrecta rechazada, acceso válido al dashboard, cierre de sesión y recarga permaneciendo fuera. Después se restauró el servidor habitual y se comprobó el dashboard con sus datos, sin login activado ni contraseña personal configurada. Proceso final 36444, escucha exclusivamente en 127.0.0.1:3030. La base temporal y sus sesiones quedan solo en .test-data ignorado por Git.

Pendientes antes de publicar: infraestructura/HTTPS real, backups automáticos y restauración, protección/unificación del almacenamiento heredado de secretos Calendar, OAuth web y revisión de dependencias/operación. El receptor de Telegram y la seguridad multiusuario siguen sin implementarse. Esta entrega prepara el acceso y el arranque; no declara producción completa ni bot operativo.

## 2026-11-30 — Motor central conectado al chat web

Brian pidió implementar el motor común con consulta de información y herramientas de acción, conectando primero el chat web y dejando Telegram para después.

Implementado:
- CentralAgent independiente del canal, adaptador Gemini generateContent con function calling y catálogo explícito de herramientas. Conserva firmas/IDs del proveedor entre rondas; modelo y clave reutilizan la configuración existente. Sin nuevas dependencias.
- Consulta acotada de datos estructurados financieros, agenda, suscripciones, información incorporada del correo, recuerdos, documentos de memoria y registros Violeta. Los resúmenes corregidos prevalecen y no reintroducen originales en los resultados de búsqueda. No se incluyen fixtures de la interfaz ni configuración/secrets/biblioteca de archivos arbitrarios.
- Propuestas de recuerdo, evento, ingreso/gasto y suscripción. Validación de dominio antes de mostrarlas, sin guardar todavía. Confirmación explícita protegida, mutación y auditoría atómicas, cancelación, idempotencia de mensajes y decisiones. No se ejecutan pagos ni se crean movimientos por instrucción de un documento o mediante una herramienta de confirmación del modelo.
- Turnos, trazas de herramientas, referencias consultadas y propuestas persistentes. Fallos sanitizados, cancelación de propuestas de turnos fallidos, límite de pasos/herramientas/tiempo y cuota diaria compartida con las demás funciones Gemini. La pausa interrumpe el turno al retornar del proveedor.
- Mi espacio → Conversación como vista principal del chat, panel lateral compartido, fuentes y tarjetas de acción compactas, actualización de vistas después de confirmar. Configuración → Mi cerebro permite ver estado/consumo, activar/pausar y acceder a Gemini; usa la personalidad existente en Bot. Comandos locales conservados.
- Documentación de activación, arquitectura, API, privacidad y contrato del futuro adaptador Telegram en docs/CENTRAL_AGENT.md. README actualizado.

TDD observado por cortes: módulos de almacenamiento/herramientas/modelo/motor ausentes; ruta HTTP nueva devolvía 404; componente sin propuesta. Implementación seguida de pruebas verdes. En compatibilidad se corrigieron expectativas del chat antiguo sin proveedor y la duplicación del nombre accesible Conversación. Pruebas adicionales cubren cierre/reapertura real de SQLite, repetición de confirmación, pausa en vuelo y rollback financiero si falla la auditoría.

Validación final: **139/139 pruebas**, typecheck, build, check:ui y smoke correctos. Una ejecución restringida falló en diez pruebas HTTP por EACCES/fetch a loopback; se repitió con acceso local autorizado y pasó completa. Smoke inició sus propios servidores/base temporal y verificó persistencia y transacciones. Bundle mantiene la advertencia previa >500 kB: principal aprox. 1.109 MB /315 kB gzip. git diff --check sin errores de espacios después de normalizar el final de App.tsx.

Navegador real en 127.0.0.1:3030: flujo completo con base en memoria aislada y proveedor determinista inyectado solo en el servidor de prueba. El chat consultó una cuenta sintética de 100.000 COP, preparó gasto de 5.000 COP sin aplicarlo, la confirmación mostró Guardado y el dashboard pasó a 95.000 COP. Recarga conservó la propuesta aplicada. Revisión clara/oscura y corrección del margen heredado de las etiquetas de la tarjeta; consola sin errores. Esto prueba el flujo web, no una llamada real a Gemini.

Después se detuvo el servidor de prueba y se restauró el servidor habitual con su base personal, exclusivamente 127.0.0.1:3030, PID38584. Dashboard e historial originales visibles; Configuración → Mi cerebro muestra agente pausado, credenciales pendientes y uso 0/100. No se insertaron los datos de prueba en la base personal ni se enviaron datos personales al proveedor. Tema claro restaurado. No push, despliegue ni cambios a otros proyectos.

Límites: Gemini no tiene clave configurada, por lo que falta validar una conversación real y sus herramientas contra el proveedor. Telegram no recibe mensajes todavía. La búsqueda es léxica y carga el catálogo local antes de filtrar; requiere índices para gran volumen. Documentos adjuntos solo por metadatos, sin lectura binaria; Google solo información ya incorporada. No hay edición/borrado de registros, creación de deudas ni acciones bancarias. La compactación de memoria continúa siendo extractiva local. La autenticación sigue sin activar en esta instalación local; permanecen los pendientes de producción anteriores.

## 2026-11-30 — Perfil familiar, agenda acoplable y altura de ventana

Solicitud: ordenar los selectores de Violeta, fotos circulares para los responsables con ejemplo cuando falte foto, retirar sombra del perfil, agenda acoplable y aplicación sin scroll vertical del documento.

Implementado FamilyPicker y ProfileAvatar reutilizables: selector de perfil alineado, responsables con nombre/avatar y selección accesible, foto existente o fallback local incluso ante error de carga. El retrato de ejemplo es un recurso generado con imagegen, optimizado a JPEG 192×192 (8.941 bytes) en public/avatars; no se guarda como fotografía real en los perfiles ni consulta servicios externos al mostrarlo. Eliminada sombra de la tarjeta principal de perfil. Tema y espaciado por tokens.

CalendarLayout/CalendarAgendaHeader comparten controles de desacoplar, acoplar, ocultar y mostrar. El modo flotante usa un panel fijo dentro de la ventana; Escape vuelve a acoplarlo. Ocultar conserva el contenido montado y lleva el foco al botón de restaurar. La vista tabla permanece visible aunque antes se haya ocultado la agenda. Es una ventana flotante de posición fija, sin arrastre manual. Preferencia de acoplamiento local al componente, no persistente tras recargar.

La estructura global ocupa 100dvh (fallback 100vh), con filas de altura limitada, navegación y panel principal con overflow propio. El documento no crece. En calendario de escritorio, mes y agenda reciben el espacio disponible: el mes permanece visible y solo la agenda se desplaza. En móvil, tablas y formularios largos se consultan mediante scroll interno del contenido. La pantalla de acceso conserva su propio scroll en ventanas bajas.

TDD observado: FamilyPicker inexistente y control Desacoplar agenda ausente; verde después de implementar. Corregida una dependencia de requestAnimationFrame en la primera prueba de foco usando efecto React; ejecución posterior limpia. Se actualizó una expectativa histórica de configuración que aún exigía «Sin login productivo», obsoleta desde el acceso privado implementado. Suite completa final **141/141**, typecheck/build/check:ui correctos, git diff --check sin errores. Se mantuvieron los estilos del calendario en month-calendar.css según la regla de componentes compartidos. Advertencia previa del chunk principal >500 kB permanece (~1.111 MB /316 kB gzip).

Navegador real: calendario con viewport de altura1262 y documento1262; main clientHeight/scrollHeight1206/1206. En1280×720: documento720, main664/664 y agenda508/1912 (scroll independiente). Desacoplar comprobado con position:fixed; ocultar/mostrar y acoplar sin perder eventos. En390×844: documento390×844 y contenido interno571/2919, sin overflow del documento. Perfil en claro/oscuro, avatar192px cargado con border-radius50%, tarjeta box-shadow:none y selectores en fila. Formulario de perfil en720px: scrollTop interno527,2 y documento720; campos inferiores accesibles. Cancelado sin guardar. Tema claro y viewport originales restaurados. Consola sin errores observados.

No se alteraron datos de familia, calendario ni finanzas. Sin llamadas al proveedor conversacional, push, despliegue o modificación de proyectos externos. El servidor habitual permaneció activo y sirvió el build actualizado.

## 2026-11-30 — Gráfica conjunta y navegación contextual

Se añadió la evolución del portafolio a la tarjeta de valoración: seis periodos, cambio porcentual e importes inicial/final. Componentes de gráfica y selector compartidos con los activos; tokens de ambos temas. Cálculo ponderado por cantidades actuales con centavos BigInt y fechas comunes, sin inventar precios ni movimientos históricos. Historial incompleto bloquea el total parcial; posiciones manuales/otras monedas excluidas explícitamente. Coalescencia cliente por símbolo/rango y caché existente del servidor. No cambia posiciones ni sus importes persistidos.

Buscador trasladado al extremo derecho junto al tema. Ruta y botón de volver trasladados a una barra contextual fija sobre el contenido. El contenido conserva scroll interno dentro de 100dvh. Se alineó el padding horizontal de la página con el token del separador para eliminar un desbordamiento de cuatro píxeles en móvil.

TDD: pruebas del agregador fallaron inicialmente por módulo inexistente; expectativa de ubicación contextual falló antes de mover la ruta. Después, suite completa 143/143 correcta; expectativa del selector por activo actualizada para distinguir los dos grupos de periodos. Typecheck, build y check:ui correctos; git diff --check sin errores. Permanece advertencia previa de bundle >500 kB (principal 1.114 MB /317 kB gzip).

Navegador real local: portafolio con seis posiciones y cotizaciones disponibles, intervalos 1M y 1D, gráfico individual conservando su periodo independiente. Revisión visual clara y oscura, búsqueda Calendario funcionando desde la nueva posición, ruta contextual visible. Calendario: documento1262/viewport1262, página1162/1162. Móvil390×844: documento390×844 y, tras corregir el padding, ancho cliente/scroll de página375/375 en Inversiones. Consola sin errores observados. Tema claro y viewport originales restaurados. No se escribieron datos financieros ni se llamó al proveedor conversacional. Sin push ni despliegue; build servido por el servidor habitual.

## 2026-11-30 — Jerarquía de inversiones y tarjeta bancaria visual

El total del portafolio y su porcentaje comparten ahora el estado del rango dentro de PortfolioChart: verde positivo, rojo negativo y neutro sin historial suficiente o cambio cero. El porcentaje está al lado del importe; al cambiar de intervalo desaparece el anterior antes de resolver el nuevo. Mantiene la semántica de variación de la composición actual, sin inferir ganancia realizada. Retirado de la tarjeta principal el bloque marcado (cantidad de posiciones, moneda base, fecha de cotización más antigua, captura y diferencia contra captura); los datos originales siguen almacenados y consultables en el desplegable de origen.

Gráfico individual reducido de270 a150px; portafolio220px para jerarquía primaria/secundaria, con alturas centralizadas en chartTheme. AssetIcon reutilizable con recursos locales de Vanguard, Invesco, iShares y Google descargados de sus webs públicas. Global X respondió429 y usa globo Lucide; fallback local ante error de imagen. Procedencia en public/assets/issuers/README.md. No envío de cantidades ni datos personales para obtener logos.

Mis tarjetas conserva la tabla y añade BankCard con selección, emisor, red, número enmascarado, chip, contactless y detalles de corte/pago. Ejemplo Bancolombia Visa separado en card-example.ts, solo de presentación cuando no hay tarjetas guardadas; no entra en SQLite, saldos, herramientas del agente ni opciones de pago de suscripciones. Al existir tarjetas propias desaparece el ejemplo. Sin número completo, CVV ni vencimiento inventado. Apariencia y materiales por tokens, componente compartido para las tarjetas reales. Sin disclaimer visible conforme a la petición previa.

TDD por cortes: nueva prueba de rango falló por falta de Valor del portafolio; tras implementación3/3 pruebas de inversiones. Prueba de tarjeta falló al faltar la vista bancaria; luego verde comprobando cero llamadas a save y ausencia de ejemplo cuando hay tarjeta propia. Suite final145/145; la primera ejecución restringida falló en10 pruebasHTTP por acceso denegado a loopback, repetida con permiso local y completa en verde. Typecheck/build/check:ui correctos. Permanece aviso previo de bundle>500kB (~1.118MB /318kB gzip).

Navegador real con cotizaciones disponibles: 1M negativo en rojo y1D positivo en verde junto al importe; gráfico individual visualmente compacto; logos cargados; bloque marcado ausente. Tarjeta Bancolombia en claro/oscuro, sin errores de consola. Detectado y corregido token de radio inexistente: radio final12px. En390×844 documento390×844 y página clientWidth/scrollWidth375/375; tarjeta301.6×190.16 dentro del contenedor. Tema claro y tamaño original restaurados. Ninguna escritura financiera, conexión bancaria, push ni despliegue. Servidor habitual sirve el build actualizado.

## 2026-11-30 — Skeletons y continuidad de las interacciones

Revisadas las cargas iniciales, cambios de vista y operaciones pendientes con componentes compartidos Skeleton, LoadingState, ChartFrame y FamilyLoading. Se añadieron tokens de movimiento, entrada por opacidad y soporte de movimiento reducido. El arranque espera los datos antes de mostrar las secciones y ofrece reintento ante fallo; acceso espera comprobar sesión. Resumen, información, configuración, memoria, calendario, importadores y colecciones de Violeta distinguen carga de estado vacío. Chat y formularios reservan espacio para progreso, con indicadores accesibles y botones ocupados.

Inversiones deriva el estado pendiente de la solicitud actual (símbolo/composición, rango y actualización), evitando el fotograma vacío anterior al efecto. El gráfico de portafolio mantiene 220px y el individual150px durante carga, error y contenido. Porcentaje, captions y pie conservan espacio; el nuevo historial entra con opacidad. Un refresco del mismo rango mantiene datos visibles. Las consultas familiares iniciales se contabilizan hasta resolver/cancelar; el polling posterior no oculta el contenido.

TDD por cortes: módulo de carga inexistente, marco del gráfico ausente y contador de consultas inexistente produjeron los fallos esperados antes de implementar. Se actualizaron expectativas SSR que antes exigían secciones vacías durante el arranque. Corregida la promesa rechazada de una animación cancelada en HappyDOM. Suite completa final147/147, typecheck/build/check:ui correctos. Evidencia local en .test-data/loading-final.txt, loading-build.txt y loading-ui.txt. Permanece el aviso previo del bundle principal >500kB (~1.121MB /319kB gzip).

Navegador real: navegación por todas las secciones principales y subpáginas de finanzas, calendario, Violeta y configuración; formularios abiertos/cancelados, vistas tabla/calendario, acoplar/desacoplar agenda, panel de conversación y pantalla completa. Sin errores de consola observados. Portafolio: tarjeta498,5px antes/después del cambio de rango en escritorio y gráfico220px. En390×844, tarjeta513,9px tanto en rango cargado como durante la carga real de3M con skeleton; contenido375/375px sin overflow horizontal. Viewport restaurado; estado final del gráfico resuelto y consola sin errores. Detalle de cobertura y límites en docs/INTERACTION_STATES.md.

No se ejecutaron acciones destructivas, conexiones externas nuevas, OAuth, envíos Telegram ni llamadas conversacionales de pago. No se modificaron datos financieros/familiares. Sin push ni despliegue. El servidor local habitual sirve el build actualizado. Esta revisión no afirma validar todas las operaciones de proveedores externos.

## 2026-12-01 — Preparación de migración a Render

Brian solicitó comenzar la migración, dejar las claves configurables en Render y publicar la app. Confirmó el proyecto CODOSBRAIN / Production mediante su enlace; verificado en Dashboard, sin servicios existentes en ese proyecto. Se conserva el alcance en CodosBrain, sin modificar otros servicios del workspace.

Implementado DeploymentSecrets: validación y lectura de GEMINI_API_KEY, GEMINI_PAID_PROJECT, GOOGLE_CLIENT_ID/SECRET, TELEGRAM_BOT_TOKEN y CODOS_CONNECTORS_KEY. No se consultaron ni copiaron claves locales. Las variables de entorno prevalecen sobre las credenciales guardadas; las claves no pasan al frontend ni activan procesamiento. Calendar configurado por entorno utiliza el almacén cifrado; las configuraciones heredadas permanecen intactas. Rotar ID OAuth descarta tokens de otro cliente; los secretos OAuth del entorno no se guardan al persistir tokens. Clave de cifrado estable de32bytes base64, compatible con generateValue de Render.

Runtime admite RENDER_EXTERNAL_URL solamente en Render y sigue exigiendo HTTPS, contraseña scrypt válida y ruta persistente antes de abrir SQLite. Se actualizaron instrucciones Google para cliente web y callbacks HTTPS. render.yaml y docs/RENDER.md describen una instancia Node22.23.2, Virginia, plan0.5c-512mb, disco1GB en /var/data, /health y autodeploy desactivado. Precio base verificado en documentación oficial:7,25USD/mes, IA/excedentes/impuestos aparte. El CLI Render no está instalado; la referencia YAML fue contrastada con la especificación actual, sin afirmar validación CLI.

TDD: prueba de secretos falló por módulo ausente; prueba de origen Render falló por CODOS_PUBLIC_ORIGIN obligatorio; verdes tras implementar. Añadida reapertura de tokens cifrados con misma clave y rechazo de otra. Una expectativa UI antigua exigía cliente de escritorio y se actualizó a cliente web. Suite final151/151, typecheck/build/check:ui correctos, smoke local con datos sintéticos correcto, persistencia tras reinicio y rechazo de origen/CSRF comprobados. Permanece advertencia previa de bundle>500kB. Ninguna llamada real de IA ni importación/transmisión de la base personal en esta preparación.

Acceso inicial simplificado: CODOS_PASSWORD acepta una contraseña de14–256caracteres como secreto del servidor y calcula scrypt al iniciar, sin escribir el texto en SQLite ni devolverlo al cliente. CODOS_PASSWORD_HASH conserva prioridad para instalaciones que necesiten sesiones estables entre reinicios; con contraseña directa se invalidan las sesiones al reiniciar. TDD observado: módulo ausente, luego2/2 pruebas verdes y typecheck correcto.

Código preparado subido a la rama codex/render-production. En Dashboard quedó preparado, todavía sin enviar, el formulario de creación de codosbrain dentro del proyecto indicado: Node, rama verificada, Virginia, disco1GB, /health, autodeploy Off y nombres de variables. Falta que Brian complete su contraseña y secretos y confirme la creación del recurso de pago. No se ha declarado el servicio live ni se han migrado datos personales. La configuración no se considera guardada como servicio hasta enviar ese formulario.
Verificación final con contraseña por entorno:153/153 pruebas correctas; smoke local completo correcto. Ningún secreto real usado en las pruebas.

## 2026-12-01 — Primer despliegue Render activo

Brian completó los secretos y envió el formulario. Servicio codosbrain srv-dc7cra6k1f9s73dcvd30 en CODOSBRAIN / Production, URL https://codosbrain.onrender.com, una instancia0.5c-512mb en Virginia y disco persistente1GB /var/data. Autodeploy Off. Deploy dep-dc7craek1f9s73dcveg0 de commit c9bb2e2c1a90ed926134928dfc1a7040dbcd3cc3 confirmado live por el conector; finalizó2026-12-01T13:38:50Z. Build y typecheck remotos correctos, auditoría npm reportó0vulnerabilidades. Logs de arranque correctos; advertencias conocidas de SQLite experimental y bundle grande.

Navegador real HTTPS: pantalla de contraseña visible; /health devuelve status ok; /api/session devuelve authenticationRequired true y authenticated false; /api/state anónimo devuelve Inicia sesión para continuar, sin datos. La prueba HTTP desde PowerShell recibió un challenge403 de Cloudflare y no se contabiliza como rechazo de la aplicación; la comprobación posterior se hizo con navegación normal. No se inició sesión ni se verificaron cookies de una sesión autenticada. No se leyó la contraseña.

En Environment se confirmó que GEMINI_API_KEY tiene un valor guardado sin registrarlo ni copiarlo, y GEMINI_PAID_PROJECT continúa false. No se ha comprobado la validez de la clave con el proveedor ni se han realizado llamadas facturables. Gmail/Calendar todavía necesitan cliente OAuth web y consentimiento independiente; una API key no equivale a autorización del correo. Datos personales locales todavía no transferidos a Render; restauración y persistencia con datos tras redeploy pendientes. No se modificaron otros servicios del workspace.

## 2026-12-01 — Diciembre de Monymi como presupuesto inicial online

Brian autorizó copiar exclusivamente la versión más reciente del presupuesto de diciembre de 2026 desde Monymi a CodosBrain online. Lectura de UI autenticada: categorías, grupos, asignaciones, estados completados e historial. No se modificaron registros de Monymi. El destino estaba sin registros financieros ni gastos y pasó quick_check.

La operación monymi-import existente se probó primero en SQLite en memoria dentro del servicio, incluyendo igualdad de totales e idempotencia. Después se creó un respaldo consistente mediante VACUUM INTO, verificado con integrity_check y permisos 0600. Importación en transacción BEGIN IMMEDIATE con condición de destino financiero vacío y validaciones antes de COMMIT. La copia conserva procedencia y gastos sin cuentas vinculadas; no modifica saldos bancarios ni ejecuta pagos. El periodo local abarca el historial observado desde noviembre hasta diciembre, pues la fuente no muestra fechas de periodo.

Verificación real tras recargar la web: un único presupuesto, grupos y totales coincidentes con Monymi, historial incorporado. Snapshot privado y resultado en data/monymi-diciembre-2026-production-2026-12-01.json (ignorado por Git); respaldo y snapshot también en el disco privado de Render. No se migró la base local completa ni otras entidades. Sin cambios al código ejecutable, push o despliegue; se utilizó el importador existente. Los ejemplos de presentación existentes siguen siendo fixtures, no registros importados. Restauración del respaldo y persistencia tras redeploy aún no probadas.

## 2026-12-01 — Consumo de API en el menú principal

Panel persistente con estimación USD diaria y mensual, llamadas/límite y detalle de tokens/modelo/tarifas. Endpoint autenticado sin caché sobre contadores cifrados ya existentes; zona Bogotá, aislamiento por propietario y cálculo entero. Skeleton inicial, conservación del último dato ante error y actualización al usar chat, recuperar foco y cada 15 segundos. Alcance y límites documentados en docs/API_USAGE.md.

TDD: fallos iniciales por método/módulo ausentes, después pruebas verdes de resumen, cambio de día/mes, aislamiento, precio, carga, error y reintento. Release aislada sobre c9bb2e2 con únicamente este cambio: 155/155 pruebas, compilación TypeScript y build correctos. check:ui correcto; persiste advertencia previa de bundle grande. Otros cambios simultáneos del agente en la carpeta compartida no forman parte de esta validación ni de este release.

Navegador real en 127.0.0.1:3031: panel al pie del menú, importe pequeño visible, detalle desplegable y temas claro/oscuro verificados con datos sintéticos en una base de prueba separada. Sin llamadas facturables. Publicación y verificación remota pendientes al registrar esta entrada.
