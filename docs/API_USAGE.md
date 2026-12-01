# Consumo de API

El pie del menú principal muestra el coste estimado de hoy y del mes en USD, las llamadas del día y el límite compartido de Gemini. El detalle incluye tokens de entrada/salida, modelo, tarifas y enlaces al proveedor. Actualiza cada 15 segundos mientras la página está visible, al recuperar foco y al cambiar el historial del chat. Si falla la consulta conserva el último dato y marca que está desactualizado.

`GET /api/usage` requiere la sesión de la aplicación y utiliza los contadores cifrados existentes, aislados por propietario. No realiza llamadas a Gemini. Día y mes se calculan en America/Bogota. Los reintentos reservados cuentan como llamadas; los tokens provienen de las respuestas registradas por chat, correo e importadores.

La tarifa centralizada de `shared/api-usage.ts` para Gemini 3.1 Flash-Lite es 0,25 USD por millón de tokens de entrada de texto y 1,50 USD por millón de salida, incluido razonamiento. Verificada el 1 de diciembre de 2026 en https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite. Cálculo con enteros en nanodólares, sin redondear cada llamada. La interfaz conserva hasta seis decimales para mostrar importes pequeños.

Es una estimación del consumo registrado por CodosBrain, no la factura de Google: excluye uso externo, impuestos, descuentos/caché y solicitudes que no reportaron tokens. El límite diario es de llamadas, no de dinero. Si cambia el modelo o su tarifa habrá que versionar las tarifas por periodo; actualmente todos los consumidores comparten un modelo fijo.
