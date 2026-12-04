# Auditoría UI, UX y seguridad — 3 de diciembre de 2026

## Resultado y alcance

Auditoría local del código y de la aplicación en `127.0.0.1:3030`. Se consolidaron los controles compartidos, se definió el contrato de Atomic Design y se corrigieron hallazgos de accesibilidad, densidad móvil, privacidad de sesión y protección de archivos internos. No hubo push, despliegue, cambios de credenciales ni escritura de datos personales de prueba.

La auditoría está completada para el alcance descrito; no equivale a certificar todos los estados posibles, accesibilidad WCAG completa, aislamiento multiusuario productivo ni ausencia de vulnerabilidades. Los hallazgos abiertos aparecen al final con criterios de cierre.

## Método y cobertura

- Lectura de arquitectura, tokens, componentes, estilos, navegación, autenticación, rutas HTTP, documentos, enlaces compartidos, integraciones y herramientas del agente.
- Guard estático sobre 106 archivos TSX: propietario único de controles nativos, tablas y cuadrícula mensual; seis consumidores de calendario. Se revisan también tokens semánticos, colores y tipografía.
- Recorrido real de Inicio, Conversación y 46 subsecciones: Finanzas (8), Calendario (6), Suscripciones y facturas (4), Violeta (11), Salud (2), Notas (5), Documentos (1), Configuración (9).
- En ese recorrido: barra contextual de 50 px en escritorio, sin desbordamiento horizontal del documento ni botones visibles sin nombre accesible. Las comprobaciones de etiquetas se limitan a los campos expuestos en las vistas visitadas, no a todos los formularios y errores posibles.
- Inspección visual de Inicio, Configuración, Inversiones y Calendario a 1280×720; Configuración y Calendario a 390×844; Inversiones en claro y oscuro. Apertura y cancelación del formulario real de evento sin guardado. No se afirma haber inspeccionado cada subsección en todos los tamaños y temas.
- Pruebas sintéticas de comportamiento y HTTP sin documentos personales; inspección de dependencias mediante npm audit. Se consultó el aviso público de la dependencia detectada.
- Comprobación del servidor local reiniciado mediante HEAD: `/` responde 200 y rutas privadas ficticias de `data`, `server` y `data` codificado responden 404. No se descargaron archivos privados para demostrar la protección.

## Sistema de diseño y composición

Contrato vigente: [DESIGN_SYSTEM_AGENT_GUIDE.md](DESIGN_SYSTEM_AGENT_GUIDE.md), complementario a [MARFIL_DESIGN_SYSTEM.md](MARFIL_DESIGN_SYSTEM.md). AGENTS.md local dirige a los agentes a esta guía.

| Capa | Contrato implementado |
|---|---|
| Fundamentos | Tokens de color, tipografía, espacio, tamaño, radio y movimiento en `src/tokens.css` |
| Átomos | ActionControl, InputControl, SelectControl y TextareaControl; Button, Badge, Surface y Skeleton |
| Moléculas | Field con etiqueta/ayuda/error asociados; NavItem, métricas, cabeceras y selectores |
| Organismos | Tabla, calendario mensual, barra de herramientas, compositor y notificaciones |
| Plantillas | Shell, SectionTools, WorkspaceSplit, CardGrid y FormPage |
| Páginas | Estado, consultas y validación de dominio; composición de capas inferiores |

Se migraron 168 usos de campos nativos en 45 archivos y 71 usos de botones nativos en 14 archivos. Solo el archivo de átomos crea ahora esos elementos HTML. Los controles financieros Input/Select son adaptadores de Field y los átomos, preservando referencias, atributos y comportamiento nativo. Esta unificación de propiedad no elimina por sí sola todo el CSS heredado ni convierte cada disposición de dominio en una plantilla genérica.

`check:ui` impide reintroducir controles nativos en páginas, tokens desconocidos y renderizadores independientes de tablas/meses. No es un comprobador completo del grafo de dependencias ni sustituye revisión visual. Las reglas de escalamiento establecen dependencia descendente, reutilización, variantes tipadas, propiedad del espaciado, estados y excepciones documentadas.

## Hallazgos corregidos

Prioridad: alta = corregir antes de exposición afectada; media = corregir para reducir riesgo o inconsistencia; baja = pulido con impacto acotado. No son puntuaciones CVSS propias.

| ID | Prioridad y hallazgo | Corrección y evidencia |
|---|---|---|
| UI-01 | Media: campos y botones repartidos entre implementaciones nativas/adaptadores | Átomos únicos y Field; migración de consumidores; guard de arquitectura; pruebas nativas y de asociación de errores |
| UI-02 | Media: tipografía financiera con fuente y aliases propios | Uso de `--font-body` y escala semántica común; retirados seis aliases de tamaño del adaptador |
| UI-03 | Media: hover destructivo claro por debajo de 4.5:1 | Token semántico revisado; contraste pasa de 4.16:1 a 7.32:1 en claro; 7.03:1 oscuro |
| UI-04 | Media: navegación/filtros móviles pequeños y cabecera demasiado alta | Regreso y filtros verificados a 44 px; búsqueda y avisos en una fila; filtros desplazables sin quitar opciones; documento de 390 px sin overflow |
| SEC-01 | Media: borradores privados de reintento permanecían tras logout explícito | Limpieza de namespaces de sessionStorage y caché familiar; prueba roja antes y verde después; preferencias ajenas conservadas |
| SEC-02 | Alta si un servidor estático/de desarrollo sirve el workspace: ausencia de frontera explícita para archivos internos | Middleware anterior a Vite/static bloquea rutas privadas, extensiones sensibles y codificaciones; fallback sintético antes respondía 200 y ahora 404. No se demostró ni se afirma una filtración real de producción |
| SEC-03 | Alta según advisory; dependencia de desarrollo: `ws` vulnerable a agotamiento de memoria | Lockfile actualizado de 8.22.0 a 8.23.0; npm audit pasa de una vulnerabilidad alta a cero conocidas. Procede de happy-dom de pruebas, no demuestra un WebSocket productivo vulnerable |
| SEC-04 | Defensa adicional: políticas de recursos y capacidades del navegador | CORP same-origin y Permissions-Policy para cámara, micrófono, ubicación y pagos; comprobadas en HTTP. No afectan la selección de archivos |

Aviso de dependencia: [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr). El resultado de npm audit describe la base de avisos disponible durante esta revisión, no vulnerabilidades desconocidas.

## Revisión de seguridad por superficie

| Superficie | Controles observados | Alcance o límite |
|---|---|---|
| Acceso | Scrypt, sesiones aleatorias con hash en almacenamiento, caducidad/revocación; cookies HttpOnly/Secure en producción | Revisión de código y tests; no inspección de cookies reales ni configuración Render |
| Solicitudes | Comprobación de host/origen/Fetch Metadata, CSRF por sesión, límites de cuerpo | Tests HTTP existentes verdes; no prueba distribuida de carga o evasión de proxy |
| Datos y acciones | Propiedad de referencias, validación de importes/versiones, transacciones, idempotencia y auditoría | No certificación multiusuario; el producto actual sigue requiriendo revisión específica antes de ampliar usuarios |
| Adjuntos | Tipos y firmas, límites de tamaño, pertenencia, rutas autenticadas; CSP sandbox/nosniff al servir archivos | No antivirus ni análisis especializado de documentos maliciosos; ver cuotas pendientes |
| Compartir | Tokens explícitos y revocables; notas comprueban vínculo de adjuntos; presupuesto excluye soportes | El poseedor del enlace puede acceder; no caducidad automática general |
| Cliente | React escapa contenido; sin sinks detectados por el guard; no imports runtime de servidor detectados | Scanner de patrones, no análisis formal de flujo de datos ni escaneo de historial Git |
| Agente | Herramientas delimitadas, validaciones, referencias y versiones; sin shell/URL arbitraria como herramienta | La separación de instrucciones no prueba inmunidad a prompt injection; faltan evaluaciones adversarias sistemáticas |
| OAuth/Telegram | OAuth con state/PKCE; credenciales cifradas; verificaciones de remitente/chat y revocación de canal | Revisión de implementación; no se activaron servicios, enviaron mensajes ni leyeron credenciales |
| Persistencia | Cifrado de credenciales con AES-GCM | Base de datos/documentos no cifrados íntegramente por la app; protección de disco/backups no auditada |
| Repositorio | Guard de rutas privadas, patrones de credenciales y ejecución en cliente añadido a CI | No detecta toda PII ni secretos históricos; nunca imprime el valor que coincidió |

No se encontró evidencia de una filtración confirmada en las rutas comprobadas. No se leyó `.env`, auth.json ni cookies; el análisis de secretos inspecciona código y nombres de rutas permitidos, no almacenes privados.

## Hallazgos abiertos y criterios de cierre

| ID | Prioridad | Pendiente y criterio de cierre |
|---|---|---|
| SEC-05 | Alta antes de ampliar exposición/usuarios | Auditar configuración efectiva de Render, secretos, discos, backups, restauración y separación de usuarios. Cerrar con evidencia en el entorno autorizado, sin publicar secretos |
| SEC-06 | Media | Añadir cuota acumulada al almacenamiento familiar, además del límite por archivo/petición. Cerrar con pruebas de concurrencia, límite y recuperación sin perder registros |
| SEC-07 | Media | Enlaces públicos sin expiración general. Definir caducidad opcional/por defecto y comprobar revocación, caché y expiración |
| SEC-08 | Media | Pruebas adversarias de instrucciones en adjuntos/correos y acciones destructivas del agente. Cerrar con evals reproducibles que preserven autoridad, identidad, alcance y atomicidad |
| SEC-09 | Media | Logout limpia borradores explícitamente; caducidad conserva reintentos para evitar duplicados. No se garantiza borrado de toda memoria ni resolución de respuestas en vuelo. Definir retención y frontera de sesión sin perder idempotencia |
| UX-05 | Media | Bundle inicial de 1.174 kB minificado (336 kB gzip). Dividir por rutas/organismos pesados y medir carga, interacción y regresiones con presupuestos de rendimiento |
| UX-06 | Media | Inversiones muestra cotización actual junto a porcentaje de serie histórica; último punto puede diferir del valor vivo. Clarificar fecha/base de ambos y probar mercado abierto, datos parciales y fuera de sesión antes de presentarlo como rendimiento homogéneo |
| UI-05 | Media | Geometría/reset heredados en styles/monymi/pappy; seis ciclos de vida de diálogos distribuidos. Consolidar por cortes verificados, sin reset masivo ni biblioteca paralela |
| A11Y-01 | Media | Controles auxiliares densos del calendario siguen menores a 44 px; selección de celda completa es alternativa. Revisar teclado/lector de pantalla, zoom 200%, foco y todos los modales con datos/error/carga |

No se ocultaron estos puntos mediante cambios de etiquetas de estado ni se declaró la app lista para una certificación empresarial. Son una lista de trabajo posterior a la auditoría, no hallazgos ya corregidos.

## Verificación reproducible

- TDD: rojo por módulo de campos ausente → implementación → dos pruebas verdes de contratos nativos/etiqueta/error. Pruebas de sistema de diseño conservadas.
- TDD: logout dejaba borrador → limpieza explícita → prueba verde con preferencia no privada conservada.
- TDD: fallback estático sintético aceptaba ruta privada → frontera → prueba verde con rutas codificadas y pública permitida.
- Contraste: check rojo del hover destructivo 4.16:1 → token → verde en ambos temas.
- Suite completa: **237/237**, cero fallos/omitidos; log local `.test-data/deep-audit-tests.txt`.
- `typecheck`, `check:ui`, `check:security` y `build` finales pasan. Vite mantiene aviso conocido de chunk >500 kB.
- `npm audit`: **0 vulnerabilidades conocidas** tras actualización; evidencia local `.test-data/security-dependencies-after.json`.
- Navegador final: filtros y regreso de 44 px, sin overflow a 390×844; formulario de evento accesible y cancelado; sin errores/warnings de consola capturados en esa sesión final. No se extrapola a sesiones históricas.
- Reinicio exclusivamente local, receptor Telegram desactivado; `/` 200 y rutas privadas ficticias 404. Los checks de sockets requirieron ejecución autorizada fuera de la restricción de sockets del sandbox.

Los logs de pruebas permanecen ignorados por Git. Este informe evita copiar importes personales, nombres de documentos o credenciales.
