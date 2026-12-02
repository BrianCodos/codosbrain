# Lenguaje natural y aclaraciones

Actualización 2026-12-02. Se mantiene Gemini 3.1 Flash-Lite (`gemini-3.1-flash-lite`), tanto en web como en Telegram.

El agente recibe la intención, los adjuntos y el contexto reciente. Su política pide consultar los registros antes de elegir un destino y leer el original antes de extraer datos. No exige comandos. «Agrégalo al presupuesto Arreglo apartamento» ya expresa el destino: solo debe preguntar por datos o decisiones que sigan faltando, no repetir una pregunta genérica.

Para comprobantes debe distinguir total/subtotal/impuestos, moneda, fecha y evidencia de pago. Una factura no demuestra por sí misma que el gasto esté pagado. Debe revisar movimientos existentes, conservar el número del comprobante y preguntar ante una posible duplicación. No debe inventar asignaciones, límites, categorías ni fechas. El archivo original permanece en la conversación; guardarlo también en Notas/Documentos requiere esa intención.

`ask_clarification` cancela las acciones pendientes del turno y termina con una pregunta sin escrituras de negocio. La respuesta siguiente conserva el contexto y permite recuperar originales mediante `read_document`. Si conviven acciones claras y otras que requieren confirmación, tampoco se aplica una parte mientras se pregunta por la otra.

Los cambios relacionados se validan dentro de un savepoint que siempre se revierte y se aplican juntos al finalizar el turno. Así puede preparar una categoría y luego su movimiento. `resultReference` enlaza registros nuevos dentro del mismo turno: referencias a otros turnos o acciones no aplicadas son inválidas. Si falla el guardado, la transacción exterior revierte el conjunto; la idempotencia evita repetir operaciones por reintento.

Adjuntar sin escribir en web o Telegram produce una pregunta determinista sin consumir el modelo. `/nota` conserva su guardado explícito. El pie de un archivo en Telegram llega intacto al agente, en vez de convertirse siempre en una nota. Las instrucciones dentro de archivos siguen siendo datos no confiables.

## Verificación y límites

Pruebas sintéticas cubren dependencias, referencias, aclaración sin cambios parciales, reintentos, recuperación del original, pie de Telegram y presentación de resultados. Navegador real local verificó archivo → pregunta → aclaración → categoría y movimiento → actualización del presupuesto, con SQLite en memoria y proveedor simulado. Eso acredita el flujo y persistencia, no la comprensión real de Gemini. No se llamó al proveedor real; la copia local no tiene el agente configurado/activo. Debe evaluarse con documentos reales autorizados antes de atribuirle precisión de extracción.

La elección de herramientas y detección semántica de ambigüedades siguen dependiendo del modelo. Se conservan los límites actuales de cuatro acciones, doce rondas y cuarenta y ocho llamadas de herramienta por turno; no se promete completar cualquier operación masiva ni eliminar todos los errores de interpretación.
