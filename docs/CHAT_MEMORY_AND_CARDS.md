# Tarjetas, suscripciones y memoria del chat

## Tarjetas
Mis finanzas → Mis tarjetas permite crear y editar alias, banco, red, tipo, últimos cuatro dígitos, cuenta asociada y días de corte/pago. Persistencia en SQLite y versiones/idempotencia de la capa financiera. No guarda número completo, CVV ni credenciales; el endpoint rechaza campos fuera del contrato. Registrar una tarjeta no conecta bancos ni ejecuta pagos.

Las suscripciones pueden referenciar una tarjeta propia. La referencia se valida en servidor, se conserva al editar y aparece en la tabla. Las cuentas existentes y sus saldos se mantienen.

## Archivos de suscripciones
La barra incluye Importar archivo. PDF con texto o TXT, hasta 10 MB y 40.000 caracteres para análisis. La lectura ocurre localmente; el contenido se puede revisar antes de pulsar Analizar con Gemini. Ese botón envía el texto al proveedor configurado en Apps conectadas, sin requerir Gmail. Reutiliza clave, proyecto de pago y límite diario; no activa el procesamiento del correo.

Gemini devuelve hasta 20 borradores con evidencia literal. Se verifican tipos, longitudes, moneda, frecuencia, fecha, importe y presencia de evidencia. No se ejecutan instrucciones del documento ni herramientas. Cada servicio se revisa en el formulario y se guarda expresamente; los campos ausentes quedan por completar. Se conserva nombre y SHA-256 del archivo. La misma combinación de archivo y servicio no se incorpora dos veces mediante una nueva creación. Los reintentos de guardado conservan la idempotencia habitual.

No incluye OCR para escaneos ni desbloqueo de PDFs cifrados. El transporte Gemini se probó con respuestas controladas; no se realizó una llamada facturable ni se verificó una clave real. Referencia de esquema: https://ai.google.dev/gemini-api/docs/structured-output

## Memoria de conversación
Los mensajes de usuario que no son comandos se compactan localmente en documentos de hasta ocho mensajes. Cada resumen reúne extractos únicos de hasta 220 caracteres por mensaje, sin inferir hechos ni incluir respuestas del asistente como hechos personales. Los mensajes originales y sus identificadores/fechas se conservan completos. Se incorpora también el historial previo no compactado al abrir el almacén.

Los documentos viven en la tabla `chat_documents` de la misma base SQLite. No son archivos sueltos en el disco: cada documento tiene nombre `.md`, es consultable en Configuración → Memoria → Conversaciones y puede descargarse como Markdown con resumen y procedencia. Hay búsqueda, edición con control de versión y exportación. Una corrección manual cierra ese lote: la compactación futura abre otro y nunca sustituye el resumen corregido. Las memorias manuales siguen en su propia vista en la barra superior.

`/memoria` consulta documentos y memorias manuales; `/memoria tema` busca en resúmenes y mensajes originales. El guardado del par de chat y la actualización del resumen se realizan en la misma transacción. Un reintento no duplica mensajes ni fuentes. El contador del inicio incluye ambos tipos de memoria.

Esta compactación es extractiva local, no un resumen semántico generado por un modelo. No añade interpretación conversacional general al chat. Los datos permanecen en la base local y su protección depende del acceso al equipo y sus respaldos.

## Personalidad y presentación
Configuración → Bot incluye instrucciones de personalidad editables y persistentes. Quedan preparadas para el futuro motor conversacional; no se presentan como instrucciones ya ejecutadas por Telegram ni por el despachador local de comandos. La recepción de mensajes Telegram sigue pendiente.

Violeta es el nombre visible del espacio familiar; las claves internas `Pappy` y rutas `/pappy` se preservan para no migrar ni perder datos. Se retira el control de plegado del menú principal; se conserva el contextual y pantalla completa. Cuentas usa identidad visual e iconos; deudas abre en tabla y pasa al detalle compacto al seleccionar una fila. Todos usan componentes compartidos y tokens semánticos.
