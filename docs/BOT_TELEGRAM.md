# Telegram: configuración y conversación

Actualización 2026-12-01: recepción y respuesta de texto conectadas al mismo CentralAgent del chat web. Un solo propietario, usuario y chat privado; no grupos. La verificación del token y la recepción son estados distintos.

## Verificación desde la app

1. Configuración → Bot: guardar token e IDs personales, verificar token. Los dos IDs deben coincidir; el token vacío conserva el anterior.
2. Con parámetros completos y token verificado, el receptor se inicia automáticamente. Esperar «Recepción de mensajes: Activa» y una fecha de Última conexión.
3. Abrir el @usuario mostrado en Telegram y enviar /start. La respuesta de bienvenida no consume Gemini.
4. Enviar una consulta nueva. Para lenguaje natural, Gemini debe estar configurado y el agente activo en Mi cerebro. Se aplican su cuota, memoria y reglas de claridad.
5. Revisar Último mensaje recibido y Última respuesta enviada. La última conexión acredita polling exitoso; la fecha de envío acredita que Telegram aceptó la respuesta, no que la persona la haya leído.

El botón Pausar recepción detiene nuevas operaciones; Activar recepción las reanuda. No se ejecutan mensajes anteriores a la primera activación ni recibidos durante una pausa. Reenviar la petición después de activar. El historial de consultas procesadas se comparte con el chat web; las vistas consultan los mismos registros persistidos.

## Implementación

- `TelegramSettings` conserva la validación, cifrado y getMe existentes. `TelegramChannel` utiliza getUpdates con long polling de 20 segundos y sendMessage, solo contra api.telegram.org, sin redirecciones. No abre un endpoint webhook público.
- Arranque y apagado ligados a server/index.ts. Una instancia, sin receptor adicional. Un webhook o segundo consumidor existente produce un error visible; no se elimina ni reconfigura automáticamente.
- Entrada estricta: mensaje nuevo, chat privado, from.id y chat.id iguales a los IDs autorizados, remitente humano. Otros usuarios/grupos se ignoran sin enviar sus textos al modelo ni responderles. No se procesan mensajes editados.
- Los reenvíos se consideran evidencia y requieren que el usuario escriba una instrucción propia. Texto hasta 4000 caracteres. Fotos, documentos y audios admitidos llegan al agente con el pie como instrucción del usuario; el contenido del archivo sigue siendo evidencia no confiable. Un archivo sin instrucción provoca una pregunta, no un guardado automático en Notas. /nota guarda texto y adjuntos explícitos sin Gemini. Los álbumes se agrupan de forma persistente por cuenta, ruta autorizada, época y media_group_id; se analizan juntos en un turno (hasta diez archivos, 6 MiB por archivo y 12 MiB totales). Ver docs/NOTES.md y docs/AGENT_NATURAL_LANGUAGE.md.
- Cola y cursor persistentes en SQLite. Se guardan antes de confirmar el offset. Clave de turno basada en bot, usuario y update_id: los reintentos reutilizan el resultado del motor. Las respuestas se guardan antes de enviarse y se dividen en fragmentos compatibles, sin parse_mode ni previsualización de enlaces.
- Un fallo al entregar reintenta el envío, no la acción. Si Telegram aceptó una respuesta pero la conexión se perdió antes del acuse, puede aparecer un mensaje duplicado: sendMessage no ofrece clave idempotente. No se promete entrega exactamente una vez.
- La autorización se comprueba también durante el turno y antes de aplicar mutaciones; pausar o cambiar token/usuario/chat invalida el trabajo pendiente. Cambiar el destino no redirige respuestas de una conversación anterior. Los errores remotos se sanejan y no exponen tokens ni cuerpos de mensajes en logs.
- Estado de conexión, última recepción, último envío y error visibles. Backoff para red, cuota y conflicto; la cuota del agente es compartida con la web. Cola/auditoría no tienen purga automática.

`GET /api/bot` conserva metadatos sin token y añade estado operativo. `POST /api/bot/channel` recibe `{enabled,version}` con sesión/CSRF y versión optimista. `POST /api/bot/verify` sigue verificando identidad. La credencial permanece cifrada en connectors; base y clave deben respaldarse juntas.

## Comprobaciones

Pruebas sintéticas: filtro de usuario/grupo, reenvíos, mensajes antiguos, deduplicación, recuperación tras cerrar/reabrir SQLite, fallo de entrega sin repetir modelo, pausa durante consulta antes de escritura, HTTP/CSRF y controles UI. Chrome real local verificó recepción Activa, fechas, Pausada y reactivación; Telegram/Gemini inyectados, sin usar datos personales ni credenciales reales en las pruebas. El resultado remoto concreto se documenta en IMPLEMENTATION.md.

Referencia oficial consultada: [Bot API: getUpdates y entrega de mensajes](https://core.telegram.org/bots/api). Se usa la configuración del servicio Render existente; no se crearon servicios, credenciales ni permisos externos nuevos.
Para una copia local mientras Render atiende el mismo bot, iniciar con CODOS_TELEGRAM_RECEIVER=false en ese proceso. El valor predeterminado sigue activo; no cambiar la configuración del bot ni arrancar dos consumidores.

## Varias imágenes — 2026-12-07

Seleccionar varias fotos en Telegram y enviarlas como álbum, con una instrucción en el pie. Se conserva el orden de updates y se combinan los pies de texto; la versión con mayor resolución de cada foto se descarga una sola vez. Fotos enviadas como mensajes independientes siguen siendo turnos distintos. Para conservar el archivo sin la compresión de Telegram, enviarlo como documento de imagen admitido.

La cola espera al menos dos segundos sin nuevas piezas del álbum y drena páginas completas de updates antes de cerrarlo. Telegram no incluye un número esperado de piezas ni señal de fin: una pieza que llegue después del cierre recibe un aviso para reenviar el álbum completo. No se añade a una consulta ya iniciada ni cambia su clave idempotente. La cola sobrevive reinicios; conserva IDs de originales descargados y resultados del agente para reintentos. Un archivo inválido o un exceso de tamaño bloquea el análisis de todo el álbum, aunque puedan quedar originales previos en el almacenamiento privado. Sin pie/instrucción, pregunta una sola vez y conserva los adjuntos sin consumir IA.

Pruebas con transporte inyectado: álbum de diez en dos polls y reinicio SQLite, usuario ajeno excluido, máxima resolución, cierre estable, archivo inválido y álbum sin instrucción. No equivalen a una prueba con Telegram/Gemini reales. Referencia: [Message y media_group_id](https://core.telegram.org/bots/api#message).

## Verificación de notas de voz — 2026-12-07

El campo message.voice entra por el mismo canal privado autorizado. Se corrigió la asignación forzada de OGG: respeta audio/ogg (Opus), audio/mpeg (MP3) y audio/mp4 (M4A), normaliza alias audio/opus, audio/mp3, audio/m4a y audio/x-m4a, y conserva nombre y MIME coherentes. Si Telegram omite MIME se mantiene el respaldo OGG; otro MIME explícito se rechaza. El original sigue validándose por firma básica y límite de 6 MiB. No es validación completa del códec.

Sin texto: descarga y conserva el original del chat y pregunta qué hacer, sin consumo de IA ni registro automático en Notas. Un mensaje posterior como «Transcribe la nota de voz anterior» permite al agente recuperar el original mediante read_document; Gemini recibe bytes base64 y MIME tipado (M4A como audio/m4a). Una instrucción explícita junto al audio se conserva. /nota continúa guardando el original sin Gemini. El audio sigue siendo evidencia y no autoriza por sí solo operaciones.

Pruebas de integración con transportes sintéticos: recepción sin caption, persistencia de bytes, aclaración sin IA, consulta posterior, petición Gemini serializada y respuesta Telegram, sin duplicar descarga/turno en redelivery; tres formatos, alias, MIME inválido y tamaño excesivo. Además, regresiones de desconocidos, rutas de descarga, pausas y álbumes. No se usó un audio hablado real ni se acredita calidad de transcripción o entrega real en producción; no se activó otro receptor ni se desplegó.

Fuentes oficiales: [Telegram Voice](https://core.telegram.org/bots/api#voice), [formatos de sendVoice](https://core.telegram.org/bots/api#sendvoice) y [comprensión de audio de Gemini](https://ai.google.dev/gemini-api/docs/audio).
