# Inversiones

La vista combina posiciones locales y datos públicos de mercado. La captura original es una referencia independiente de las cotizaciones y no se sobrescribe al actualizar.

## Datos y precisión

- Importación local de posiciones desde una captura estructurada autorizada; los datos personales de origen no forman parte del repositorio.
- Cantidades como cadenas decimales de hasta ocho cifras decimales; importes como centavos USD enteros. La valoración multiplica decimales con BigInt y redondea una sola vez por posición, al centavo más próximo, mitades hacia arriba.
- USD es la interpretación de la captura, no una conversión desde COP. Totales por moneda separados.
- La diferencia entre la suma de posiciones y el total mostrado por la fuente se conserva en el registro de importación.
- Las variaciones rojas de la captura se conservan como información de periodo desconocido. `costMinor: null` y `costComplete: false` evitan inventar costos de compra.
- Importación `investment-snapshot` atómica e idempotente, referencia de origen única, rechazo de duplicados dentro de la captura y validación de decimales. Las posiciones manuales antiguas siguen funcionando.
- Los archivos de origen y los importadores puntuales con cifras personales se conservan localmente, excluidos de Git. Las importaciones se validan antes de escribir y se respaldan con VACUUM INTO.

## Fuente y actualización

`server/market.ts` encapsula el endpoint público de gráficos de Yahoo Finance. No es una API contractual con garantía de disponibilidad. No requiere credenciales en esta implementación y puede cambiar, limitar peticiones o dejar de responder. Referencia de demoras: https://help.yahoo.com/kb/finance/article-exchanges-data-delays-sln2310.html

Solo salen símbolo, intervalo y rango hacia un host fijo HTTPS. Las rutas locales aceptan únicamente símbolos habilitados en el portafolio, mantienen Host/Origin y no habilitan CORS. Sin operaciones de inversión, broker ni acceso a otras cuentas.

El servidor consulta cotizaciones al arrancar y cada 300 segundos, aun con la pestaña cerrada. El cliente consulta al montar, al recuperar visibilidad y cada 300 segundos mientras es visible. El temporizador del cliente actualiza también el gráfico seleccionado y el resumen financiero. Apagar el equipo o detener el servidor suspende las consultas. No hay servicio instalado para arrancar con Windows.

La caché SQLite conserva gráficos y precios entre reinicios; TTL de cinco minutos, coalescencia de solicitudes concurrentes, timeout de doce segundos y pausa de cinco minutos después de un fallo. Los errores conservan el último dato con fecha y aviso; sin datos previos se muestran los valores de referencia y un historial no disponible. Las fechas de consulta y de cotización son independientes. Se distingue sesión regular del intervalo fuera de sesión; no se afirma tiempo real.

## Gráfico y semántica

| Selector | Consulta | Lectura |
|---|---|---|
| 1D | 1d / 5m | Última sesión disponible, barras de cinco minutos |
| 1S | 5d / 30m | Cinco sesiones, barras de treinta minutos |
| 1M | 1mo / 1d | Cierres diarios |
| 3M | 3mo / 1d | Cierres diarios |
| 5M | 6mo / 1d | Recorte a cinco meses naturales, con ajuste de fin de mes |
| 1A | 1y / 1d | Cierres diarios |

Porcentaje del gráfico: último punto / primer punto − 1; no es P&L de la posición. Se muestran fechas y observaciones reales. El precio principal es la última cotización disponible, que puede ser posterior al último cierre diario del gráfico. No se calculan dividendos, comisiones, costo fiscal ni rendimiento total. No se inventan precios para huecos de mercado.

La interfaz reutiliza Button, Badge, Surface, SectionHeader y Disclosure, tokens semánticos y Recharts. Incluye distribución, lista seleccionable, tooltip y navegación del gráfico por teclado. Las cantidades nuevas por compras/ventas requieren una actualización explícita; no hay sincronización con broker. El formulario manual existente continúa limitado a unidades enteras y valoración manual.

## Validación

### Evolución conjunta del portafolio

La tarjeta total incorpora los mismos seis periodos que los activos mediante `MarketHistoryChart` y `HistoryRangePicker` compartidos. Cada observación suma cantidad actual × precio histórico de cada posición cotizada en USD, redondeando por posición a centavos con BigInt. El porcentaje compara el primer y último total del intervalo. Es una valoración histórica de la composición actual, no rendimiento personal realizado ni una media aritmética de precios unitarios; no reconstruye compras, ventas, aportes, retiros o dividendos.

Solo se usan observaciones comunes a todos los símbolos: instante exacto en intradía y fecha UTC en series diarias. No se rellenan huecos. Si falta un historial completo, no se presenta la suma parcial como portafolio completo. Posiciones manuales y otras monedas quedan excluidas con contador visible. Los fallos de refresco conservan el historial anterior del mismo periodo con estado pendiente. Las solicitudes simultáneas del activo y portafolio se comparten por símbolo/rango y reutilizan la caché del servidor; al exterior siguen saliendo únicamente símbolos e intervalos.

Ver IMPLEMENTATION.md: pruebas de precisión, rollback, idempotencia, caché, fallos, solicitudes permitidas, carreras entre intervalos, refresco y conservación del gráfico sin conexión; verificación de navegador y 36 historiales reales. Las respuestas de prueba son fixtures sintéticos y no se presentan como evidencia de mercado real.
