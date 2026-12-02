# Notas

Biblioteca independiente de Documentos y de la memoria del chat. Texto, imágenes y audio con originales persistidos en SQLite; misma fuente para web, agente y Telegram.

## Uso

- Menú principal → Notas: Todas, Texto, Imágenes, Audio y Archivadas. Crear, buscar, editar, archivar/restaurar y consultar en chat. Las notas pueden combinar texto y archivos; por eso pueden aparecer en más de un filtro.
- `/nota tu texto` en web o Telegram guarda directamente, sin consumir Gemini. Con adjuntos guarda también sus originales. `/notas` cambia el enfoque; el agente mantiene acceso al resto de la app.
- Lenguaje natural: pedir guardar, buscar, editar o borrar notas. Los cambios claros se aplican; las ambigüedades requieren aclaración. El agente debe consultar los registros/archivos y sus versiones antes de modificar o vincular originales.
- Telegram: fotos, mensajes de voz, audio y documentos admitidos llegan al chat con su original. El pie escrito por el usuario indica qué hacer; para guardar en Notas puede usar `/nota` o pedirlo con lenguaje natural. Sin instrucción se pregunta el destino antes de crear registros. El contenido del archivo nunca autoriza acciones. Los álbumes no se agrupan; los reenvíos mantienen la revisión explícita del canal.
- Al guardar audio se conserva el original; no se genera una transcripción automática. «Consultar en chat» adjunta el original para pedir análisis o transcripción al agente configurado.

## Límites y persistencia

6 MB por archivo, tres archivos/12 MB por nota; texto hasta 12.000 caracteres, mensajes del chat hasta 4.000; almacenamiento de originales compartido de 250 MB. PNG, JPG, WebP, PDF, UTF-8 TXT/MD/CSV y MP3, WAV, OGG/Opus, M4A, WebM, FLAC. La reproducción depende de los códecs del navegador; siempre puede descargarse el original.

`notes` separa propietario, ID, clave idempotente y hash del contenido. Versiones optimistas para edición/archivo. La creación desde `/nota` es atómica con el turno y su respuesta. Borrar una nota no purga originales ni auditoría. No hay purga automática de archivos subidos y no vinculados.

API autenticada y con CSRF para mutaciones: GET/POST `/api/notes`, PATCH/DELETE `/api/notes/:id`, GET `/api/notes/:id/files/:fileId`. Descarga ligada a una referencia real, sin rutas arbitrarias, con MIME y rangos HTTP para audio. La vista se refresca al recuperar foco y cada diez segundos mientras es visible, para incorporar Telegram.

Telegram valida propietario/chat antes de pedir getFile. Descarga solo desde api.telegram.org, sin redirecciones, con ruta validada, timeout y máximo de bytes comprobado también durante streaming. Cola, ID del original y respuesta persistidos; reintentos reutilizan la clave por update_id. Una pausa invalida la escritura y aborta la descarga. El contenido de archivos y sus nombres son datos, nunca autorización.

## Verificación

Pruebas de almacenamiento, idempotencia, conflictos, enlaces a originales autorizados, HTTP/CSRF/rangos, `/nota` sin proveedor, guardado/filtros/archivo UI y recepción de audio sintético por Telegram. Ver IMPLEMENTATION.md para resultados y prueba real de navegador. Las pruebas de Telegram/Gemini usan transportes sintéticos; no se presentan como llamadas reales al proveedor.

Referencias oficiales: [Telegram getFile](https://core.telegram.org/bots/api#getfile), [formatos de audio Gemini](https://ai.google.dev/gemini-api/docs/audio). Para M4A se conserva audio/mp4 en el navegador y se envía audio/m4a al modelo.
