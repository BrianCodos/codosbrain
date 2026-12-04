# Codos Brain: copiloto personal y periférico wearable

Fecha de incorporación: 2026-12-03 (America/Bogota).

## Resumen recibido de Brian

Se conserva a continuación el texto entregado por Brian como dirección del producto. Las referencias de compra, cableado y hardware son las del resumen recibido; esta tarea no verifica precios, existencias ni montaje. Los rótulos de fuentes del original no incluían URLs. El estado actual del checkout y la propuesta mínima se distinguen al final de este documento.

1. Qué estamos construyendo

Codos Brain es mi proyecto de digitalización personal y copiloto. La pantalla es una forma de interactuar con él, no el producto entero. Quiero construir yo mismo un periférico externo que eventualmente pueda llevar puesto: primero una cajita, luego probar formato clip, colgante o audífono. La forma final no está decidida.
- Infraestructura propia: orquestación, permisos, tareas, historial y conectores propios, sin depender de Hermes ni de otro arnés para operar.
- Gemini es el primer proveedor de razonamiento detrás de una interfaz reemplazable. No guarda la identidad ni la memoria del sistema. Render es el destino de nube, no el dueño de los datos ni un requisito para probar localmente.
- Memoria: archivos Markdown enlazados como fuente de verdad para memoria personal, preferencias y decisiones. El agente busca notas relevantes, sigue enlaces, recupera solo lo necesario y registra cambios con fecha y procedencia. El índice es reconstruible; una sugerencia no se convierte en una decisión aprobada. Los movimientos financieros siguen en la base transaccional, no en Markdown.
- Pantalla y wearable comparten tareas, permisos y apps autorizadas. El dispositivo recibe avisos aunque ya haya terminado la interacción de voz. No ejecuta comandos arbitrarios: pide acciones concretas al servidor.
2. Punto de partida verificado

El repo ya tiene React/Vite, Express, SQLite, módulo propio de finanzas, agenda, memoria editable y chat de comandos. El servidor tiene exportación de recuerdos del chat a Markdown, pero eso no demuestra que consulte una red de MD como memoria. La versión revisada está pensada para 127.0.0.1, no para exponerse en internet. No partir de un repo nuevo ni rediseñar el frontend. Primero revisar el estado real del checkout, los cambios sin subir y las validaciones de gastos existentes. README · Servidor

3. Qué comprar para el prototipo en Cali

Compra módulos con pines soldados, no chips sueltos. Precios de referencia de tiendas colombianas, sin envío ni herramientas:
Cant.	Pieza	Referencia
1	ESP32-S3 DevKitC N16R8, soldado	$38.900
1	Micrófono digital I²S INMP441	$21.989
1	Amplificador I²S MAX98357A	$17.083
1	Parlante de 8 Ω, 2 W	$4.700
1	Protoboard, jumpers, LED y resistencias	$25.000


Subtotal de referencia: $107.672 COP. Agrega un pulsador normalmente abierto, un cable USB de datos y, si no tienes, un multímetro. Confirma existencias y envío a Cali antes de comprar; no verifiqué el total entregado. Deja la cámara, la batería suelta y la placa a medida para después.

4. Montaje de mesa

Usa los números GPIO impresos, no la posición física. Comprueba los nombres del módulo que llegue antes de energizar.
Módulo	Conexión con ESP32-S3
INMP441	VDD → 3V3; GND y L/R → GND; SCK → GPIO4; WS → GPIO5; SD → GPIO6
MAX98357A	VIN → 5 V, GND común; BCLK → GPIO7; LRC/WS → GPIO8; DIN → GPIO9
Parlante	Entre SPK+ y SPK− del amplificador. Ningún terminal a GND
Pulsador	GPIO10 a GND, con pull-up interno
LED de captura	GPIO11 → resistencia de 330 Ω → ánodo del LED; cátodo a GND


Cablea sin alimentación y verifica con multímetro que no haya corto entre las líneas de alimentación y GND. Arranca por USB, a volumen bajo y sin usar ese parlante pegado al oído. Si el amplificador necesita una fuente de 5 V separada, une las tierras y no unas dos salidas de 5 V ni retroalimentes el USB. El micrófono va a 3,3 V, nunca a 5 V. Pinout Espressif · Ficha del micrófono · Guía del amplificador

5. Orden de implementación y pruebas
1. Probar hardware por separado. Con ESP-IDF, comprueba botón y LED, luego reproduce un tono a volumen bajo y finalmente graba un clip que puedas escuchar en Windows. Para el micrófono, empieza con I²S Philips, reloj de dos ranuras de 32 bits y canal izquierdo; convierte la captura a PCM mono de 16 bits/16 kHz para la prueba. No grabar y reproducir a la vez en esta versión.
2. Probar el flujo sin tocar datos reales. En una SQLite de pruebas, manda primero un texto simulado: «Registra 56 mil de mercado». Reutiliza la lógica de finanzas existente; valida monto, moneda y concepto en el servidor. Si falta un dato obligatorio, pregunta. Usa un ID por comando: reenviar ese mismo ID debe dejar un solo gasto. No digas «registrado» hasta confirmar el guardado.
3. Unir las piezas. Primera versión: ESP32 por USB al PC; un puente local recibe el clip y llama a Codos Brain en localhost. El servidor devuelve estado y una respuesta breve; el dispositivo la reproduce. Empieza con respuesta grabada o voz de Windows antes de añadir síntesis o modelos externos. Mantén el protocolo del periférico separado del transporte para cambiar USB por Wi‑Fi o un puente móvil más adelante.
4. Añadir avisos que llegan solos. Dispara una tarea ficticia y deja que el periférico avise al terminar, sin otro comando de voz. Guarda el evento hasta entregarlo; si el dispositivo se desconecta, lo recupera al volver y no lo anuncia dos veces. La pantalla muestra el mismo estado. Si falla, no debe decir «listo».
5. Añadir «Ey, Cody» y mi voz. Son dos pruebas distintas: detectar la frase y verificar quién habló. Primero valida la captura con botón; luego añade activación local, enciende el LED al capturar y prueba mi voz, otras voces, ruido y grabaciones. La frase personalizada en WakeNet requiere validar el modelo y no equivale a verificar identidad. Si hay duda, no ejecutar. La voz no sustituye la confirmación de acciones sensibles.
6. Hacerlo portátil y después llevarlo a Render. Primero prueba una caja con clip y una batería externa USB comercial. Mide autonomía, calidad del micrófono, volumen y reconexión antes de diseñar una placa o batería propia. Para nube, crea una entrada autenticada para dispositivos, con credenciales revocables, HTTPS y almacenamiento persistente con respaldos. No abras el servidor local actual ni metas la llave de Gemini en el firmware. Servicios web · Discos persistentes
Primer trabajo en Codex: guarda este resumen en docs/CODOS_BRAIN_WEARABLE.md, inspecciona el checkout y propón el cambio mínimo para probar un gasto ficticio desde un comando, guardado una sola vez y confirmado al periférico. No despliegues ni migres datos reales para esta prueba.

---

## Inspección del checkout — 2026-12-03

Esta sección describe código inspeccionado, no una verificación del dispositivo ni del servicio remoto.

- Rama: `codex/render-production`; HEAD `baee5d0d5ab27496a782c660298c924932650a6c`. Comparación con la referencia local `origin/codex/render-production`: 0 commits por delante y 0 por detrás. No se ejecutó fetch; esto no acredita el estado actual de GitHub.
- Al iniciar había una modificación ajena en `tests/notifications-ui.test.tsx`. Durante la revisión aparecieron además cambios concurrentes en `src/App.tsx`, `src/notifications.css`, `src/notifications.tsx` y `src/ui.tsx`. Se preservan; los resultados de validación corresponden al workspace disponible al ejecutarlos.
- React/Vite, Express y SQLite siguen siendo la base. No se requiere otro repositorio ni rediseño del frontend.
- El punto 2 del resumen necesita una precisión: ya existe `CentralAgent`, una interfaz `AgentModel` con adaptador Gemini y un canal Telegram. También hay configuración de producción con HTTPS, contraseña y base persistente en `server/runtime.ts`; `IMPLEMENTATION.md` registra publicaciones anteriores. Esta tarea no comprobó producción ni autoriza otra publicación. El proceso local sigue limitado a `127.0.0.1`.
- `server/chat-memory.ts` y el motor consultan memoria almacenada en SQLite; exportar Markdown no implementa la red de archivos enlazados solicitada. Esa arquitectura sigue siendo trabajo futuro, fuera de la prueba de gasto.
- `server/notifications.ts` construye avisos de agenda/pagos y conserva estados de lectura. No constituye una cola de entrega a dispositivos con acuse, reconexión y deduplicación de reproducción.

### Validaciones de gastos existentes

| Pieza | Comportamiento observado en código |
| --- | --- |
| `server/finance.ts`: `integer`, `date`, `movement` | Importes COP como cadenas de enteros positivos exactos, límite de entero SQLite, fecha real, concepto y categoría obligatorios. Cuenta y presupuesto opcionales; si se proporcionan, se validan referencias del propietario, periodo y pertenencia de categoría. No es un libro de gastos multimoneda. |
| `server/finance.ts`: `write` | Guarda movimiento y resultado de operación dentro de un savepoint. La clave ya usada devuelve el resultado guardado; contenido distinto con la misma clave se rechaza. La comparación usa JSON serializado: el adaptador debe conservar el mismo contenido y orden estable al reintentar. |
| `server/agent-tools.ts` | `record_movement` reutiliza `finance.write('movements', ...)`, con procedencia del turno y clave de acción. Las acciones se validan sin persistir y se aplican al cerrar el turno. |
| `server/agent.ts`, `server/agent-store.ts` | Reintentos del mismo canal/clave recuperan el turno; mutaciones, respuesta e historial se cierran atómicamente. Un turno completo puede contener una aclaración o propuesta, por lo que `complete` por sí solo no acredita un gasto guardado. |
| `server/app.ts`: `POST /api/chat` | Ya acepta texto e `idempotencyKey`, con guardas de Host, Origin, sesión y token CSRF. La prosa se dirige al motor; `/gastos` consulta totales, no registra gastos. |

Los canales admitidos actualmente son `web` y `telegram`. No existe un canal `wearable` ni transporte USB. Un puente HTTP local puede usar el canal web existente en una instancia sintética; no debe etiquetarse como integración de dispositivo ya terminada. La comprensión de lenguaje natural depende del proveedor: las validaciones estructurales no demuestran que «56 mil de mercado» contenga moneda, categoría y fecha inequívocas.

## Cambio mínimo propuesto — pendiente de implementación

Primer corte: una prueba de integración del protocolo de comando/respuesta, con periférico simulado, sobre el motor y la API existentes. Sin firmware, captura de voz, claves reales, servidor habitual ni cambios en la UI. El objetivo es demostrar un único gasto persistido y una confirmación basada en ese registro, incluso si se pierde la primera respuesta.

Archivos propuestos:

1. `shared/peripheral-protocol.ts`: contratos acotados de comando y respuesta, independientes de USB/HTTP. El comando lleva versión, `commandId` estable y texto; la respuesta lleva el mismo ID, estado `needs_input`, `recorded` o `failed`, texto breve y, solo al guardar, `recordId`. No incluye SQL, shell ni ejecución arbitraria.
2. `tests/peripheral-expense.test.ts`: instancia `createApp` con `AgentModel` de prueba inyectado, SQLite nueva bajo `.test-data/wearable-*`, puerto efímero en `127.0.0.1` y cliente que representa al puente/periférico. Reutiliza `/api/session` y `/api/chat`; no inicia `server/index.ts`, sus workers ni la instancia de datos personales.

La traducción entre `ChatEntry` y respuesta del periférico debe ser pequeña y probada: devolver `recorded` únicamente cuando el turno terminó correctamente y contiene la acción esperada de gasto con `status: applied` y un resultado persistido identificable. Un HTTP 201, el texto «listo» del proveedor o `status: complete` sin esa acción nunca bastan. El importe de la respuesta se obtiene del resultado guardado, no de texto generado. El adaptador de respuesta puede vivir junto al contrato; si necesita importar tipos exclusivos del servidor, separar esa función en `server/peripheral-response.ts`.

### Flujo de la prueba

1. Crear la base sintética vacía y configurar únicamente el proveedor inyectado con valores ficticios, como hacen los tests actuales. No leer `.env`, secretos ni bases personales. El proveedor de prueba no tiene transporte de red.
2. Enviar «Registra 56 mil de mercado» con un `commandId` estable. El guion de prueba pide los datos no definidos: moneda, categoría y fecha. No asociar una cuenta ni un presupuesto por suposición. Comprobar cero gastos y respuesta `needs_input`.
3. En un nuevo comando explícito, usar «Registra 56000 COP de mercado, categoría Alimentación, fecha 2026-12-03, sin cuenta ni presupuesto». El proveedor sintético entrega `record_movement` con esos datos y autorización clara citando el mensaje. Esto ejercita el motor real, no demuestra comprensión real de Gemini.
4. Mapear cada ID a una clave estable, por ejemplo `wearable-test:<commandId>`, dentro del límite de 100 caracteres del motor. Conservar el ID y el texto originales en reintentos; la aclaración es un comando nuevo, no una reutilización de la clave con contenido diferente.
5. Comprobar exactamente un gasto por `56000` COP, con concepto, categoría, fecha y procedencia, y una respuesta `recorded` con su ID. La confirmación breve puede ser «Registrado: 56.000 COP de mercado».
6. Descartar la primera respuesta del lado cliente, repetir el mismo comando y comprobar el mismo gasto/turno sin otra llamada al proveedor. Cerrar y reabrir la SQLite sintética y repetir otra vez: sigue existiendo un solo gasto y se recupera la confirmación guardada.
7. Reutilizar el ID con otro contenido debe fallar. Importes inválidos, referencias inválidas, fallo del proveedor o fallo al persistir no deben producir `recorded` ni cambios parciales. La prueba de fallo de persistencia debe inyectar el fallo dentro de la transacción y comprobar rollback, no solo simular un error anterior al guardado.

Aplicar TDD por cortes: primero fallo esperado de contrato/adaptador; implementación mínima y verde. Después el caso integrado de gasto/reintento/reapertura, y después aclaraciones y fallos. No cambiar reglas financieras para acomodar el fixture ni añadir un parser general de lenguaje natural.

### Qué demuestra y qué queda después

Este corte probará persistencia, correlación del comando y respuesta al periférico simulado. La confirmación sonora en un ESP32 real, reconocimiento de voz y precisión semántica de Gemini quedan pendientes. Los fixtures no deben instalarse como proveedor alternativo en la aplicación real.

Siguiente corte: puente USB local que transporte ese contrato y reproduzca una respuesta grabada o voz de Windows. Después, cola persistente de eventos y acuses con deduplicación en servidor y dispositivo; reintentar un gasto no equivale a garantizar que un aviso se reproduzca una sola vez. Las pruebas de desconexión y pérdida de acuse deberán cubrir esa diferencia. Pantalla y dispositivo consultarán el mismo estado de tarea.

La memoria Markdown enlazada, activación «Ey, Cody», verificación de hablante, batería y entrada autenticada de dispositivos en Render se mantienen en la hoja de ruta del resumen. No forman parte de este primer cambio. No se han implementado ni desplegado por guardar este documento.

## Comprobaciones de esta revisión

- Resumen recibido preservado íntegro, verificado por comparación del texto normalizando saltos de línea.
- Suite existente: 237/237 pruebas correctas con acceso a loopback. La ejecución restringida anterior tuvo 220 correctas y 17 fallos HTTP (`fetch failed` / `EACCES`); la repetición autorizada resolvió esos fallos sin modificar código de aplicación.
- `npm run typecheck`, `npm run check:ui`, `npm run check:security` y `npm run build`: correctos. Persiste la advertencia previa de bundle mayor de 500 kB y la advertencia experimental de SQLite.
- Logs locales: `.test-data/wearable-review-test.txt`, `wearable-review-test-loopback.txt`, `wearable-review-typecheck.txt`, `wearable-review-check-ui.txt`, `wearable-review-check-security.txt` y `wearable-review-build.txt`, todos bajo `.test-data/`.
- Esta entrega solo añade documentación y evidencia. No implementa los archivos propuestos, por lo que no hay un ciclo TDD nuevo ni una prueba del periférico completada. No se abrió navegador: no se modificó UI y la verificación visual del futuro flujo queda pendiente. No se probaron hardware, compras ni servicios remotos; no se migraron datos reales, hicieron commits, push o despliegues.
