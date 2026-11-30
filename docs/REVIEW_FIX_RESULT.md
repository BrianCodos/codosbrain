Corregidos los dos defectos con regresiones RED → GREEN:

- Claves pendientes conservadas por payload durante reintentos y recarga.
- Borrador de memoria preservado, con revisión explícita ante conflictos.

Validación: **10/10 tests**, typecheck, build y smoke correctos. Navegador no utilizado; validación interactiva pendiente.

Resultados en [REVIEW_FIX_RESULT.md](docs/REVIEW_FIX_RESULT.md) e [IMPLEMENTATION.md](IMPLEMENTATION.md). Sin commits, despliegues ni datos reales.