# Revisión independiente — correcciones requeridas

Dictamen: NO aprobado, 2 errores lógicos, sin defectos de seguridad concretos detectados en ámbito local. No ejecutar navegador: permiso denegado explícitamente; no eludirlo. No commit/push/despliegue. Corregir SOLO estos fallos, con TDD RED/GREEN real y regresiones, sin ampliar features.

1. ALTO: src/api.ts pendingKey() conserva una sola clave por endpoint y reemplaza la operación pendiente cuando cambia payload. Si A se guarda pero se pierde respuesta, luego se intenta B (incluso rechazada por servidor), restaurar A genera otra clave y duplica. Conservar claves no reconciliadas por payload o impedir reemplazo hasta reconciliación explícita. Añadir test A(persistido sin respuesta)->B->A y verificar una sola A; también cobertura persistencia del registro de operaciones tras recarga y no descartar otras claves al completar una.

2. MEDIO: src/App.tsx edición de memoria usa objeto editing separado de state. Si PATCH confirma v2 pero refresh falla, editing queda v1. Actualizar datos no lo reconcilia y el reintento falla siempre por versión. Concurrente otra pestaña produce problema similar. Recuperación debe conservar borrador, hacer visible conflicto, sincronizar/reconciliar versión solo de forma explícita segura (no sobreescribir cambios ajenos sin avisar), permitir salir del atasco sin perder el texto. Añadir pruebas de comportamiento real de recuperación, no solo SSR inicial.

Sugerencias no bloqueantes del revisor: cobertura HTTP Sec-Fetch-Site cross-site, JSON demasiado grande, payload conflictivo de idempotencia.

Usar runtime .tools/node y dependencias existentes. Ejecutar npm test, npm run typecheck, npm run build y npm run smoke al terminar. Escribir resumen en docs/REVIEW_FIX_RESULT.md y actualizar IMPLEMENTATION.md con límites honestos. Browser continúa pendiente; no abrir URL en navegador ni usar otro mecanismo para eludir la denegación.
