# Deudas y lectura local

La sección Deudas usa `DebtWorkspace`, `MetricCard`, `PageToolbar`, `ViewSwitcher` y `Table`, con tokens Marfil compartidos entre claro y oscuro.

## Alcance

- Acreedor, concepto, tipo, referencia, desembolso, capital COP, plazo de 1–360 meses, primera cuota, tasa efectiva mensual constante, seguro/cargos mensuales y notas.
- Plan mensual de cuota fija de capital e intereses, con cargos separados. Cálculo BigInt en pesos enteros, interés sobre saldo redondeado al peso más próximo (mitades hacia arriba), menor cuota entera que amortiza dentro del plazo y ajuste final. Fechas mensuales conservan el día original y ajustan al último día válido.
- El plan original es una proyección, no un extracto bancario. Los abonos existentes son de capital y no se convierten automáticamente en cuotas pagadas. No incluye tasas variables, interés diario, mora, amortización anticipada recalculada ni contabilización de intereses efectivamente pagados.
- `preview-debt.ts` aporta un crédito de 12.000.000 COP, 24 meses, 1,2 % mensual y 18.000 COP de seguro. Tiene marca interna `demo`; no se escribe en SQLite ni altera cuentas o totales personales. Sin etiquetas visibles de ejemplo según instrucción de Brian.

## Importar archivo

PDF con texto seleccionable y TXT UTF-8, hasta 10 MB; máximo 50 páginas PDF y 500.000 caracteres. PDF.js y su worker se sirven localmente. No se envían archivos a proveedores. No hay OCR para fotos/escaneos; PDF con contraseña se rechaza con una indicación en el formulario.

El extractor solo reconoce líneas explícitas `Etiqueta: valor`. No convierte tasa anual a mensual ni interpreta instrucciones del documento. Etiquetas duplicadas/ambiguas y campos ausentes se dejan vacíos. El usuario revisa y completa todo antes de Guardar deuda. Plantilla descargable en `/templates/credito.txt`.

Se guardan condiciones, nombre y SHA-256 del archivo; no se almacena el documento completo ni su texto. Mismo archivo en una segunda importación se rechaza; reintentos de la misma solicitud son idempotentes. Guardar confirma éxito únicamente tras refrescar los datos persistidos. Errores conservan el formulario. Las deudas antiguas mantienen su historial y no reciben condiciones inventadas.

Referencia conceptual del plan: [CFPB, amortización](https://www.consumerfinance.gov/ask-cfpb/what-is-amortization-and-how-could-it-affect-my-auto-loan-en-771/). Las convenciones de redondeo anteriores son propias de esta implementación; deben compararse con el contrato antes de registrar un crédito real.

## Navegación y calendario

Calendario de pagos pertenece a Calendario. Los accesos desde Inicio y el resumen financiero abren ese destino; facturas y obligaciones conservan sus almacenes. Controles de vistas, creación, actualización y filtros se agrupan en PageToolbar. La agenda lateral tiene desplazamiento independiente en escritorio y la cuadrícula ajusta su altura; en móvil se apilan.
