# Notificaciones, suscripciones y facturas

## Fuente única

`finance.subscriptions` conserva los servicios con `recordType` (`subscription` o `bill`), precio en unidades menores, moneda, frecuencia, próximo vencimiento, tarjeta opcional y notas. La frecuencia admite un cobro único o semanal, mensual, trimestral y anual. Los registros anteriores siguen siendo suscripciones.

`shared/billing.ts` proyecta el vencimiento activo como evento de pago, sin duplicar registros en la agenda. Calendario, organizador y notificaciones consultan esa proyección. Editar la fecha modifica el vencimiento; archivar o liquidar un cobro único lo retira de los pendientes. Los eventos derivados se gestionan desde el servicio de origen.

Registrar un pago es una declaración del usuario, no una transferencia ni un gasto automático. La operación `subscription-paid` conserva historial, versión, auditoría e idempotencia. En recurrencias avanza el vencimiento manteniendo el día original cuando el mes lo permite (31 de enero → 28 de febrero → 31 de marzo). Los totales del organizador separan monedas y no convierten USD a COP.

## Centro de avisos

`server/notifications.ts` genera avisos deterministas a partir de agenda local (incluidos registros de salud), vencimientos de servicios y obligaciones del calendario financiero. Prioriza vencidos, próximos a comenzar, hoy y siguientes. La zona de referencia es Bogotá; se puede configurar una anticipación de 1, 3, 7, 14 o 30 días.

La fecha forma parte de la identidad del aviso: reprogramar produce un aviso nuevo. No se copian eventos ni se crean trabajos repetidos. Los estados leído, descartado y pospuesto 24 horas se guardan en SQLite por propietario, junto con las preferencias. Las rutas están bajo la autenticación y protección CSRF existentes. Descartar un aviso no borra el registro de origen; se puede restaurar.

`NotificationCenter` se reutiliza en escritorio y móvil; `NotificationCard` separa presentación y acciones. El diálogo nativo conserva foco, se cierra con Escape y vuelve al botón de apertura. Se actualiza al guardar datos, recuperar foco y cada 30 segundos mientras la app está abierta. Usa componentes y tokens compartidos; contiene carga, error, reintento y estado vacío.

Para incorporar otra fuente, añadir su adaptación al constructor puro con identificador estable, fecha, categoría, severidad y destino; mantener las pruebas de pertenencia, duplicados y vencimientos. No incluir ejemplos de presentación como hechos personales.

## Alcance actual

Los avisos son internos a la app. No se activaron notificaciones del sistema operativo, push, correo ni Telegram, ni alertas con la app cerrada. Los eventos remotos que solo se consultan en Google y el calendario separado de Violeta no forman parte aún de estos proveedores. No se infieren cuotas de deuda no registradas como obligaciones.

## Calendario

Por la instrucción del 3 de diciembre, los filtros de tipo y Google Calendar viven en `SectionFilters`, inmediatamente encima del calendario, separados de la barra contextual. Fecha, crear, hoy, selector de vista y actualizar permanecen en `PageToolbar`. Las celdas usan `--color-calendar-grid`; los números usan peso de énfasis y un tamaño fijo de token para el círculo del día actual.
