# Monymi adaptado a CodosBrain

Origen: https://github.com/BrianCodos/monymi, commit `17dbd482a7d1d1df3874a0f43a46fcaf8aee3fb3`, verificado contra main el 2026-11-26. Se utilizó la copia local del repositorio de Brian exclusivamente como fuente de lectura.

Estos componentes conservan la UI original y reciben datos/callbacks locales mediante `../monymi-workspace.tsx` y `../monymi-adapter.ts`. No se copiaron hooks de autenticación, Firebase ni servicios remotos. El tema está en `../monymi.css` y `../../tailwind.config.cjs`, limitado al contenedor `.monymi-app`.

Adaptaciones deliberadas: persistencia transaccional local, importes exactos con fallback, fechas locales, labels accesibles, confirmación nativa, controles externos/destructivos deshabilitados y datos manuales de deudas/inversiones. Ver `../../docs/MONYMI_INTEGRATION.md` para diferencias funcionales pendientes. No afirmar paridad completa.

Los scripts `vendor-monymi*` registran la extracción inicial; no regenerar sobre estos archivos sin revisar y conservar las adaptaciones posteriores.
