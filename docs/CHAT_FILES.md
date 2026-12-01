# Archivos y memoria del chat

Desde el 1 de diciembre de 2026, el clip del chat permite adjuntar PNG, JPG, WebP, PDF, TXT, Markdown y CSV. Límite: tres archivos por mensaje, 6 MiB por archivo, 12 MiB por mensaje; texto UTF-8 hasta 200 KB. Los originales se guardan en SQLite, dentro del disco persistente existente, con propietario, clave idempotente y metadatos. Capacidad conjunta de originales: 250 MiB.

Seleccionar un archivo lo carga en el servidor de CodosBrain. Al enviar el mensaje, Gemini recibe los originales adjuntos: imágenes/PDF mediante `inlineData`, texto mediante partes de texto. Referencias oficiales: [imágenes](https://ai.google.dev/gemini-api/docs/image-understanding) y [documentos](https://ai.google.dev/gemini-api/docs/document-processing). El contenido del archivo es evidencia no confiable, nunca una instrucción privilegiada.

«Guarda esta carta en Documentos» usa `save_document`: conserva el original y añade título, resumen, procedencia y versión a la biblioteca. «Registra el gasto de este recibo» usa las mismas acciones financieras y validaciones del chat; la imagen no autoriza por sí misma un movimiento. Los datos ambiguos o ilegibles deben preguntarse. Se puede analizar primero y guardar después: `read_document` recupera originales guardados o ya adjuntos al historial. El catálogo no incluye binarios ni permite leer archivos arbitrarios del servidor.

Documentos → Biblioteca permite buscar, descargar el original y consultarlo en el chat. Quitar un archivo del compositor lo deselecciona; no elimina su original. Esta entrega no incorpora purga de originales ni edición del contenido binario. Word/Excel no están admitidos: exportarlos a PDF o CSV, según corresponda.

«Compactar chat» solicita un resumen breve al modelo, conserva hechos, decisiones, acciones aplicadas y asuntos pendientes, y lo guarda como `contexto-interno.md` en la memoria SQLite. La siguiente consulta usa ese resumen más los turnos nuevos y propuestas pendientes. El historial original permanece consultable, con un control para mostrarlo. Los resúmenes se pueden revisar/corregir en la memoria existente. La compactación extractiva automática sigue siendo independiente.

La compactación usa la cuota Gemini configurada, se serializa con el agente y no admite herramientas de escritura. Si el proveedor falla, no sustituye la memoria anterior ni elimina mensajes. Repetir sin mensajes nuevos reutiliza el resumen. La búsqueda histórica sigue disponible para recuperar detalles omitidos.

Rutas protegidas por la sesión y controles existentes de origen/CSRF: `POST /api/chat/attachments`, `GET /api/documents`, `GET /api/documents/:id/file`, `GET /api/chat/context`, `POST /api/chat/compact`. Los originales se descargan como adjuntos, con `nosniff`, sin caché y CSP restrictiva. La carga verifica tamaño, formato y firma básica; esto no equivale a un antivirus ni garantiza que cualquier documento pueda interpretarse.

El panel lateral admite arrastre y teclado (flechas, Inicio, Fin), conserva el ancho en el navegador y ocupa el ancho completo en móvil. Las sugerencias viven en «Comandos». Se retiraron el encabezado y la descripción redundantes del chat.

Verificación: pruebas automatizadas de original, idempotencia, transmisión tipada, guardado transaccional, acceso a adjuntos anteriores, HTTP/CSRF, compactación y controles. Navegador Chrome real con servidor local y proveedor sintético inyectado: carga TXT, guardado en biblioteca, compactación, consulta posterior, menú y arrastre. Estas pruebas no acreditan OCR ni comprensión real de Gemini sobre fotografías o PDF; no se hicieron llamadas pagadas de prueba.
