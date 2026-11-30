# Gmail → información en CodosBrain

Primera etapa local, 2026-11-30. Implementada y comprobada con pruebas locales; **sin cuenta Gmail ni clave Gemini activadas**. No se ha enviado correo personal a un modelo ni realizado llamadas de IA de pago.

## Activación desde la app

1. Abrir **Configuración → Apps conectadas** en `http://127.0.0.1:3030`.
2. En un proyecto propio de Google Cloud, habilitar Gmail API; configurar Google Auth Platform y añadir la cuenta como usuario de prueba si corresponde. Crear un cliente OAuth **Aplicación de escritorio**. Introducir su ID y secreto directamente en la app local.
3. Pulsar **Conectar con Google** y autorizar `gmail.readonly`. Callback local: `http://127.0.0.1:3030/api/gmail/callback`. La conexión es independiente de Google Calendar y del conector Gmail de Codex.
4. Crear una clave de Gemini de un proyecto con facturación habilitada y guardarla directamente en el campo de la app. No enviarla al chat. La casilla «proyecto de pago» registra la declaración del usuario; no verifica la facturación en Google.
5. Elegir el límite diario de intentos (100 por defecto, configurable entre 1 y 1000) y pulsar **Activar procesamiento automático**. Guardar una configuración de Gemini deja el procesamiento pausado.

La primera activación establece el punto de inicio: no importa el buzón histórico. Después se recuperan novedades aunque la página esté cerrada. Computadora y servidor deben permanecer encendidos. No se instala inicio automático con Windows.

## Comportamiento entregado

- Gmail OAuth con PKCE, state de un uso, cookie HttpOnly/SameSite y renovación de tokens; solo lectura.
- Consulta incremental por `historyId` cada cinco minutos. Recuperación por fecha con solapamiento cuando Google devuelve historial vencido; páginas completas antes de adelantar el cursor. Se omiten mensajes enviados y borradores; el resto de mensajes recibidos, incluidos spam/papelera presentes en las novedades, puede analizarse. Un mensaje eliminado antes de recuperarlo no es accesible.
- Cola SQLite por cuenta/ID. El resultado de Gemini se persiste antes de incorporarlo para no pagar de nuevo después de una pausa o un fallo de registro local. Una caída justo después de una respuesta remota, antes de persistirla, puede ocasionar repetición de la llamada: no se garantiza exactamente una llamada facturada por mensaje.
- Gemini `gemini-3.1-flash-lite`, API `generateContent`, salida JSON con esquema; sin herramientas, navegación, búsqueda externa ni ejecución de instrucciones del correo. Se envían asunto, remitente, fecha y texto del mensaje; no el resto de la base personal ni las credenciales de Gmail.
- Máximo 10 análisis por ciclo; hasta 3 intentos por mensaje antes de revisión. Límite diario de intentos persistido en fecha de Bogotá, incluidos fallos; no es un presupuesto monetario duro en Google. Tokens de respuestas válidas registrados, incluido razonamiento reportado. Respuestas fallidas o incompletas pueden generar cargos no reflejados en ese contador.
- Información clasificada como finanzas, agenda, tareas, suscripciones, pedidos/reservas, memoria u otra. `Mi espacio → Información` permite ver, filtrar y buscar el resultado, sus evidencias y el texto de origen.
- Incorporación automática a **recordatorios por día** para obligaciones, eventos y tareas con fecha comprobable. Las facturas aparecen también en la vista existente de Calendario de pagos, que reúne recordatorios de factura y obligaciones financieras.
- El resto de información útil se incorpora como **memoria con procedencia**, incluida información de suscripciones y pedidos. No se crean todavía suscripciones financieras, movimientos, saldos ni un módulo dedicado de pedidos. La categoría de extracción no equivale a integración completa con cada módulo.
- Casos ambiguos, importes/fechas sin evidencia verificable, adjuntos, horarios, texto recortado y posibles cambios/duplicados quedan por revisar. Se pueden reintentar, omitir conservando el correo o guardar como nota corregida. Los registros incorporados se corrigen en Memoria o Calendario.
- Registro conjunto de información y destino dentro de una transacción: un fallo revierte ambos. Reintentos por ID no duplican registros. Posibles actualizaciones de un hilo/referencia no sobrescriben datos previos automáticamente.
- Chat local: `/correo`, `/activarcorreo`, `/pausarcorreo`. Son comandos explícitos; no se implementó conversación libre con IA ni un bot externo.

## Límites de esta etapa

- Adjuntos/PDF, horarios, conciliación de pagos y cambios/cancelaciones requieren revisión; no hay automatización completa para todos los tipos de correo. Se admiten importes exactos en COP/USD/EUR con evidencia explícita. Fechas automatizables: ISO o día/mes escrito en español con año; otros formatos se revisan.
- No se infieren diagnósticos, hábitos sensibles, compras ni pagos realizados. El modelo puede equivocarse: esquema y citas verificadas no certifican verdad semántica. Cada dato conserva origen.
- Texto máximo 24.000 caracteres; hasta 8 elementos por análisis; máximo 2.000 novedades por sincronización y 100 páginas. Si se excede, se informa error y no se adelanta el cursor. No hay importación histórica masiva ni API Batch en esta entrega.
- Las credenciales nuevas se cifran AES-256-GCM; la clave local está junto a SQLite en `<base>.connectors-key`, ignorada por Git. No protege frente a quien acceda a ambos archivos. Los correos/datos personales y las credenciales previas de Calendar conservan su almacenamiento anterior. Respaldar base y clave juntas, con almacenamiento protegido.
- Desconectar pausa y descarta tokens activos conservando el cliente y datos locales; no revoca automáticamente el consentimiento en Google ni garantiza eliminación física de restos SQLite. No hay borrado automático de datos.
- Una cuenta Gmail activa a la vez. Estado de sincronización separado por cuenta; la cola de otra cuenta no se procesa con la nueva conexión.
- No hay autenticación productiva, aislamiento multiusuario certificado, despliegue, servicio 24/7, Pub/Sub ni canal Telegram. El servidor sigue restringido a 127.0.0.1. La cola, los adaptadores y el procesador están separados de la interfaz para una futura migración.

## Referencias oficiales consultadas

- [Gmail: sincronización incremental](https://developers.google.com/workspace/gmail/api/guides/sync)
- [Gmail: autorización](https://developers.google.com/workspace/gmail/api/auth/web-server)
- [Gemini: generación de contenido](https://ai.google.dev/api/generate-content)
- [Gemini: salidas estructuradas](https://ai.google.dev/gemini-api/docs/structured-output)
- [Gemini: precios y tratamiento de datos en nivel de pago](https://ai.google.dev/gemini-api/docs/pricing)

Resultados de pruebas y límites de verificación en `IMPLEMENTATION.md`.
