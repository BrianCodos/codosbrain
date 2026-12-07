# Motor central y chat web

Implementación inicial del 2026-11-30, ampliada el 2026-12-01. El motor está conectado al chat web; su activación requiere configurar Gemini. Telegram recibe texto del usuario/chat privado autorizado mediante el mismo motor; ver BOT_TELEGRAM.md.

## Activación

1. En **Configuración → Apps conectadas**, guardar la clave de Gemini, confirmar el proyecto de pago y establecer el límite diario. No hace falta conectar Gmail para usar el chat. Introducir la clave en ese formulario, nunca en una conversación o en Git.
2. En **Configuración → Mi cerebro**, revisar los datos que se enviarán al proveedor y activar el agente.
3. Abrir **Mi espacio → Conversación** o el panel lateral. La personalidad se edita en **Configuración → Bot**.

Los comandos locales siguen disponibles sin proveedor. Una pregunta en lenguaje natural requiere el agente activo: sin credenciales devuelve un error de configuración y no consume cuota. No hay una respuesta ficticia como sustituto del proveedor.

## Flujo

```mermaid
flowchart LR
  Web[Chat web] --> Engine[Motor central]
  Telegram[Chat privado de Telegram] --> Engine
  Engine <--> Model[Gemini]
  Engine --> Read[Consulta acotada de registros]
  Read --> DB[(SQLite)]
  Engine --> Clarity{Instrucción clara}
  Clarity -->|Sí| Domain
  Clarity -->|No| Proposal[Pregunta o propuesta pendiente]
  Proposal --> Review[Aclarar, confirmar o cancelar en el chat]
  Review --> Domain[Servicios de dominio y validación]
  Domain --> DB
  DB --> Views[Dashboard y vistas]
```

`CentralAgent` es independiente de Express y del canal. `AgentModel` separa el proveedor del motor. El adaptador inicial utiliza la API REST `generateContent` y function calling, conservando las firmas de pensamiento y los identificadores de llamadas en las rondas de herramientas. No se persiste ni muestra el pensamiento interno. Referencias oficiales: [generateContent](https://ai.google.dev/api/generate-content) y [function calling](https://ai.google.dev/gemini-api/docs/function-calling).

## Consulta y memoria

El chat es el mecanismo principal de comunicación y gestión; la web representa el mismo estado estructurado. Los comandos de `shared/agent-focus.ts` cubren las secciones: `/finanzas`, `/agenda` (o `/calendario`), `/memoria`, `/violeta`, `/suscripciones`, `/informacion`, `/documentos`, `/notas`, `/salud`, `/configuracion`, `/notificaciones`, `/espacio` y `/conversacion`. Fijan un enfoque persistente por canal; `/todo` o «Quitar enfoque» restaura el general. Se admiten solos o seguidos de una petición. Cambiar el enfoque solo no consume Gemini ni abandona la conversación.

El contexto inicial y las búsquedas/detalles aplican la lista de fuentes del enfoque en el servidor. Una búsqueda `all` se limita a esas fuentes; una consulta explícita fuera del enfoque se rechaza. Violeta no enumera finanzas; Salud filtra citas/exámenes. Configuración expone personalidad, nunca credenciales. Es una optimización de consulta, no una frontera de autorización: el historial de conversación, la memoria compactada y los adjuntos explícitos mantienen su contexto. Las validaciones y permisos de escritura siguen siendo independientes.

Configuración → Comandos permite crear, editar y eliminar hasta 20 alias por propietario. Se reservan los nombres estándar; formato de 2–30 caracteres, letras ASCII, números, guiones y guion bajo, empezando por letra. `GET/POST /api/agent/commands` consulta o guarda `{command,focus}` (null elimina). `POST /api/agent/focus` cambia el enfoque web. Las escrituras conservan sesión y CSRF; los alias usan el mismo parser en el motor.

Cada turno recibe un mapa compacto de los datos existentes (cantidades por sección, presupuestos vigentes con nombres de grupos y cuentas), además de los últimos 16 turnos. El modelo puede buscar el historial anterior y consultar textos completos por páginas. `get_budget_context` une presupuesto, grupos importados, categorías y cuentas para evitar confundir un grupo con una cuenta. `analyze_finances` agrega el libro completo filtrado en el servidor con BigInt; no calcula un total a partir de una página incompleta. Una cuenta bancaria es opcional al registrar movimientos y no se inventa a partir del nombre de un grupo.

- `get_summary`: saldos exactos por moneda, gastos históricos y contadores de registros.
- `search_records`: búsqueda por palabras en cuentas, tarjetas, movimientos, presupuestos, categorías, deudas, abonos, inversiones, obligaciones, eventos, suscripciones, recuerdos, resúmenes del chat, información incorporada del correo y registros de Violeta.
- `get_record`: detalle por referencia obtenida en la búsqueda, paginado por `offset`/`nextOffset`; incluye texto incorporado del correo, resúmenes y procedencia de memorias.
- `get_app_context`, `get_budget_context`, `analyze_finances`: contexto global, relaciones del presupuesto y análisis financiero exacto con filtros.

Se consultan registros del propietario local; no se incluyen fixtures de visualización. El agente no tiene SQL libre, acceso arbitrario al disco, herramientas HTTP ni acceso a credenciales. El catálogo omite campos de secretos, URLs y binarios. Correo significa información ya incorporada, no una lectura en vivo de Gmail. Los eventos de Google mostrados solo en el navegador no forman parte del catálogo.

La memoria usa los documentos compactados existentes en SQLite y sus correcciones. La compactación automática extractiva local se conserva. «Compactar chat» genera además un resumen semántico con Gemini, lo persiste como memoria interna y lo usa en lugar de reenviar los turnos compactados; el historial original sigue consultable. Cada conversación y acción conserva procedencia y estado; las fuentes de los registros consultados aparecen en el chat. La búsqueda es léxica, no un índice vectorial; actualmente el filtrado carga el catálogo local, por lo que habrá que indexarlo para grandes volúmenes.

## Acciones disponibles

| Herramienta | Resultado |
| --- | --- |
| `save_document` / `read_document` | Guardar el original y su información en Documentos; consultar un archivo adjunto anterior |
| `remember` | Recuerdo con referencia al turno de chat |
| `create_event` | Evento, cita, reunión, recordatorio o factura en la agenda local |
| `record_movement` | Ingreso o gasto en COP enteros, con cuenta/presupuesto opcionales |
| `create_subscription` | Suscripción registrada, con tarjeta opcional |
| `get_write_schema` | Campos y operaciones admitidos por sección |
| `manage_record` | Crear, editar, eliminar y, donde existe, archivar o restaurar un registro |
| `get_pending_actions` / `resolve_action` | Consultar propuestas pendientes y resolverlas mediante una respuesta clara en el chat |

La instrucción clara se ejecuta sin un segundo clic. Cada llamada declara `clarity`, una cita literal del mensaje actual (`instructionQuote`) y una pregunta (`question`) si necesita confirmación. Si faltan datos o existen varios candidatos, el modelo debe preguntar y esperar; no debe escoger uno. Si hay una interpretación concreta revisable, puede mostrar una tarjeta pendiente. Los argumentos antiguos sin esta clasificación siguen siendo propuestas para conservar compatibilidad.

Las herramientas validan usando servicios reales dentro de un savepoint que se revierte. Las acciones claras se aplican juntas al terminar correctamente la consulta, junto con su auditoría, respuesta e incorporación al chat, en una transacción. Un error del proveedor, pausa, referencia obsoleta o fallo de persistencia no deja cambios parciales. Una herramienta fallida sin corregir no se presenta como éxito. Las respuestas de éxito se generan desde las acciones persistidas. Editar y borrar exige haber leído el detalle y su versión durante el turno. Las claves idempotentes impiden repetir un turno o aplicar una acción dos veces, incluso después de reiniciar.

La ruta de decisión manual solo acepta el booleano `confirm`, sin modificar los datos propuestos. `resolve_action` exige consultar las propuestas pendientes y una instrucción actual clara; no recrea el registro. Un fallo cancela las acciones pendientes de ese turno. Las propuestas anteriores permanecen revisables tras reiniciar.

Cobertura de `manage_record`: eventos y recuerdos; cuentas, tarjetas, ingresos/gastos, presupuestos, categorías y grupos, deudas y abonos, inversiones, suscripciones y calendario de pagos; documentos de memoria; registros de Violeta; personalidad. La información incorporada de correo permite revisar una nota, omitir una revisión y borrar la copia local, sin inventar un correo de origen. Cancelar una reunión archiva el evento; eliminarlo borra su registro local. Las ediciones parciales conservan el resto de los campos.

El borrado de registros con dependencias se rechaza con una explicación para precisar qué hacer con ellas, sin cascadas implícitas. Los abonos son una unidad con su movimiento: editar o borrar ajusta ambos en transacción. Las correcciones de inversiones importadas conservan `originalPosition` y sus datos de captura; una valoración manual desactiva cotizaciones de esa posición. La memoria eliminada no se regenera desde las mismas fuentes; la información eliminada no se vuelve a encolar desde el mismo correo. El historial del chat y la auditoría se conservan: borrar un registro no equivale a purgar todas sus copias históricas.

Límites explícitos: no hay SQL libre ni herramientas para alterar credenciales, conexiones, despliegues, archivos arbitrarios o fixtures de interfaz. Los adjuntos nuevos requieren el flujo de archivos de la app; no se generan binarios ficticios. Las validaciones de acuerdos aceptados y responsables de Violeta siguen vigentes. La configuración de apariencia guardada solo en el navegador y la purga del historial no forman parte de estas herramientas. No se ejecutan pagos reales, transferencias, compras/ventas de activos, contratación o cancelación externa de servicios, correos ni invitaciones a Google. No se afirma cobertura total de todas las opciones de la app.

## Límites y operación

- Un turno activo por instancia. Reintentar la misma clave comparte/reutiliza el resultado; otro turno debe esperar.
- Máximo doce llamadas al modelo, 48 herramientas, seis herramientas por ronda y cuatro acciones por turno. Una tercera consulta idéntica devuelve orientación para cambiar la búsqueda; la cuarta detiene el bucle sin cambios. Los fallos recuperables de lectura no invalidan una respuesta posterior correcta; los errores de escritura sin corregir impiden afirmar éxito.
- Tiempo total máximo de 180 segundos, con hasta 30 segundos por solicitud al proveedor. Estos límites internos evitan bucles y consumo ilimitado; no son instrucciones para que el usuario reduzca una petición normal.
- Últimos 16 turnos como contexto, textos recortados; búsquedas de doce registros por página y detalles de 12000 caracteres con continuación. No se envía toda la base en cada mensaje, pero se puede recorrer por herramientas. El chat admite adjuntos PDF e imágenes mediante inlineData y texto UTF-8; ver [CHAT_FILES.md](CHAT_FILES.md). No se afirma OCR universal.
- Límite diario de llamadas compartido con correo e importaciones; contadores de intentos y tokens. Este límite no representa un presupuesto monetario garantizado.
- Clave del proveedor solo en el servidor. Rutas detrás de los controles existentes de Host, Origin, sesión y CSRF. Acceso privado/configuración de producción: [PRODUCTION.md](PRODUCTION.md).
- Instrucciones encontradas en correos, recuerdos o documentos se tratan como datos no confiables. La clasificación semántica de claridad depende de Gemini; la cita literal, las referencias, los campos permitidos y las versiones se comprueban en el servidor. Estas validaciones no garantizan que el modelo nunca interprete mal una petición.

## API y siguiente canal

- `GET /api/agent`: estado sin secretos, modelo y uso diario.
- `POST /api/agent/config`: `{ enabled, version }`.
- `POST /api/chat`: `{ text, idempotencyKey, attachmentIds? }`; comandos `/…` locales, prosa al motor.
- `POST /api/agent/actions/:id`: `{ confirm: true | false }`.

El adaptador Telegram valida usuario/chat, persiste update_id y entrega respuestas del mismo motor. Las confirmaciones se hacen mediante un nuevo mensaje claro, conservando las reglas de propuestas pendientes. No duplica reglas financieras ni expone SQL. Véase [BOT_TELEGRAM.md](BOT_TELEGRAM.md).

## Verificación

Pruebas de almacenamiento, herramientas, transporte Gemini, orquestación, HTTP y componentes; reinicio de SQLite, repetición, pausa, versiones obsoletas y rollback de múltiples acciones. Chrome real con SQLite en memoria y proveedor de prueba inyectado: cancelación directa, pregunta pendiente, confirmación por chat, borrado y agenda vacía. Esto verifica la integración, no la interpretación de lenguaje natural de Gemini. No se realizaron llamadas reales al proveedor ni pruebas sobre datos personales durante esta ampliación. Resultados en [IMPLEMENTATION.md](../IMPLEMENTATION.md).


### Adjuntos múltiples — 2026-12-07
El motor común acepta hasta diez originales distintos por turno, 6 MiB por archivo y 12 MiB combinados. Límites compartidos con el compositor, Notas y Telegram. Incluye todas las partes multimodales numeradas en orden, bajo el contrato de evidencia no confiable; exige distinguir fuentes y aclarar imágenes ilegibles. La entrega de bytes y la política no certifican fidelidad de lectura del proveedor. Telegram agrupa álbumes antes de invocar el mismo motor; ver BOT_TELEGRAM.md.
