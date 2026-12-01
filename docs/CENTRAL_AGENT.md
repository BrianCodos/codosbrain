# Motor central y chat web

Implementación del 2026-11-30. El motor está conectado al chat web; su activación requiere configurar Gemini. Telegram todavía no recibe mensajes.

## Activación

1. En **Configuración → Apps conectadas**, guardar la clave de Gemini, confirmar el proyecto de pago y establecer el límite diario. No hace falta conectar Gmail para usar el chat. Introducir la clave en ese formulario, nunca en una conversación o en Git.
2. En **Configuración → Mi cerebro**, revisar los datos que se enviarán al proveedor y activar el agente.
3. Abrir **Mi espacio → Conversación** o el panel lateral. La personalidad se edita en **Configuración → Bot**.

Los comandos locales siguen disponibles sin proveedor. Una pregunta en lenguaje natural requiere el agente activo: sin credenciales devuelve un error de configuración y no consume cuota. No hay una respuesta ficticia como sustituto del proveedor.

## Flujo

```mermaid
flowchart LR
  Web[Chat web] --> Engine[Motor central]
  Telegram[Telegram futuro] -. adaptador pendiente .-> Engine
  Engine <--> Model[Gemini]
  Engine --> Read[Consulta acotada de registros]
  Read --> DB[(SQLite)]
  Engine --> Proposal[Propuesta persistente]
  Proposal --> Review[Confirmar o cancelar en el chat]
  Review --> Domain[Servicios de dominio y validación]
  Domain --> DB
  DB --> Views[Dashboard y vistas]
```

`CentralAgent` es independiente de Express y del canal. `AgentModel` separa el proveedor del motor. El adaptador inicial utiliza la API REST `generateContent` y function calling, conservando las firmas de pensamiento y los identificadores de llamadas en las rondas de herramientas. No se persiste ni muestra el pensamiento interno. Referencias oficiales: [generateContent](https://ai.google.dev/api/generate-content) y [function calling](https://ai.google.dev/gemini-api/docs/function-calling).

## Consulta y memoria

- `get_summary`: saldos exactos por moneda, gastos históricos y contadores de registros.
- `search_records`: búsqueda por palabras en cuentas, tarjetas, movimientos, presupuestos, categorías, deudas, abonos, inversiones, obligaciones, eventos, suscripciones, recuerdos, resúmenes del chat, información incorporada del correo y registros de Violeta.
- `get_record`: detalle por referencia obtenida en la búsqueda.

Se consultan registros del propietario local; no se incluyen fixtures de visualización. El agente no tiene SQL libre, acceso arbitrario al disco, herramientas HTTP ni acceso a credenciales. El catálogo omite campos de secretos, URLs y binarios. Correo significa información ya incorporada, no una lectura en vivo de Gmail. Los eventos de Google mostrados solo en el navegador no forman parte del catálogo.

La memoria usa los documentos compactados existentes en SQLite y sus correcciones. La compactación sigue siendo extractiva local, no un resumen semántico del modelo. Los recuerdos explícitos requieren confirmación. Cada conversación y propuesta conserva procedencia y estado; las fuentes de los registros consultados aparecen en el chat. La búsqueda es léxica, no un índice vectorial; actualmente el filtrado carga el catálogo local, por lo que habrá que indexarlo para grandes volúmenes.

## Acciones disponibles

| Herramienta | Resultado al confirmar |
| --- | --- |
| `remember` | Recuerdo con referencia al turno de chat |
| `create_event` | Evento, cita, reunión, recordatorio o factura en la agenda local |
| `record_movement` | Ingreso o gasto en COP enteros, con cuenta/presupuesto opcionales |
| `create_subscription` | Suscripción registrada, con tarjeta opcional |

Las herramientas preparan propuestas y validan usando los servicios reales dentro de un savepoint que se revierte. Solo la decisión explícita en el chat guarda. La confirmación vuelve a validar las referencias y aplica el cambio y su estado de auditoría en una única transacción. Las claves idempotentes impiden repetir un turno o aplicar una propuesta dos veces, incluso después de reiniciar.

El modelo no recibe una herramienta de confirmación. La ruta de decisión solo acepta el booleano `confirm`, no nuevos datos que alteren la propuesta. Un fallo de la consulta cancela sus propuestas pendientes. Una propuesta completada permanece revisable tras reiniciar. La pausa impide nuevos turnos y detiene el turno en curso al volver del proveedor; no revoca propuestas anteriores ya presentadas al usuario.

No hay edición/borrado de registros, creación de deudas, pagos reales, transferencias, operaciones de inversión, contratación de servicios, envío de correos ni invitaciones a Google. El registro de una suscripción o una factura no realiza el pago.

## Límites y operación

- Un turno activo por instancia. Reintentar la misma clave comparte/reutiliza el resultado; otro turno debe esperar.
- Máximo cinco llamadas al modelo, doce herramientas, cuatro llamadas de herramientas por ronda y cuatro propuestas por turno.
- Tiempo total máximo de 90 segundos, con hasta 30 segundos por solicitud al proveedor.
- Últimos ocho turnos como contexto, textos recortados; búsqueda de doce registros por página y detalle limitado. No se envía toda la base en cada mensaje.
- Límite diario de llamadas compartido con correo e importaciones; contadores de intentos y tokens. Este límite no representa un presupuesto monetario garantizado.
- Clave del proveedor solo en el servidor. Rutas detrás de los controles existentes de Host, Origin, sesión y CSRF. Acceso privado/configuración de producción: [PRODUCTION.md](PRODUCTION.md).
- Instrucciones encontradas en correos, recuerdos o documentos se tratan como datos no confiables. Las validaciones y la confirmación reducen el alcance de posibles instrucciones maliciosas; no garantizan que un modelo nunca cometa un error.

## API y siguiente canal

- `GET /api/agent`: estado sin secretos, modelo y uso diario.
- `POST /api/agent/config`: `{ enabled, version }`.
- `POST /api/chat`: `{ text, idempotencyKey }`; comandos `/…` locales, prosa al motor.
- `POST /api/agent/actions/:id`: `{ confirm: true | false }`.

El siguiente adaptador Telegram debe autenticar al usuario/chat permitido, traducir `update_id` a una clave idempotente, llamar al mismo motor y ofrecer confirmaciones vinculadas al propietario y a la propuesta. El tipo de canal ya admite `telegram`, pero el webhook/polling, entrega de respuestas y controles de sus botones no están implementados. No conectar directamente Telegram a SQLite ni duplicar las reglas financieras.

## Verificación

Pruebas de almacenamiento, herramientas, transporte Gemini, orquestación, HTTP y componentes; reinicio real de SQLite y repetición de confirmación; pausa durante una consulta. Flujo de navegador con base aislada y proveedor de prueba inyectado: consulta, propuesta, confirmación y actualización del saldo. Esto comprueba la integración de la app, no una respuesta real de Gemini. La llamada real al proveedor sigue pendiente porque no hay credenciales configuradas. Resultados completos en [IMPLEMENTATION.md](../IMPLEMENTATION.md).
