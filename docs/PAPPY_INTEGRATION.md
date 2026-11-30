# Pappy dentro de CodosBrain

Integración local autorizada el 2026-11-30. Referencia: `BrianCodos/pappy`, commit `efc6dfce329a2396f8f894e4974cbc1118e3a61b`. El repositorio original se consultó en modo lectura y permanece intacto. No se copiaron credenciales, conexiones de Firebase ni registros de producción.

## Uso

Abrir CodosBrain en `http://127.0.0.1:3030/` y elegir **Pappy** en la barra principal. Crear un perfil y sus responsables. Cada perfil tiene su propia navegación contextual:

| Vista | Funcionamiento local |
| --- | --- |
| Resumen | Próximos registros, distribución de días y accesos a las áreas |
| Perfil | Datos del niño o niña, foto y datos generales |
| Calendario | Selección de días, responsable, repeticiones y notas; citas, exámenes, recordatorios y comidas proyectados en el calendario compartido |
| Salud | Citas, notas, medicamentos, exámenes y adjuntos |
| Comidas | Planificación de comidas y recetas manuales |
| Recordatorios | Registro, seguimiento, responsable y archivo |
| Documentos | Imágenes y PDF, consulta y archivo; visor PDF local paginado |
| Acuerdos | Propuesta, aceptación por los responsables, anexos y flujo de archivo |
| Contactos | Registro, edición y archivo de contactos del perfil |
| Archivados | Recuperación de registros conservados |
| Configuración | Nombres, incorporación y retirada de responsables locales |

El diseño utiliza Marfil, los temas claro/oscuro, botones, tablas y calendario mensual compartidos de CodosBrain. No se añadió el chat de Pappy. Contactos completa un acceso que existía en el resumen original sin una vista implementada.

## Persistencia y límites

- Los datos se guardan en la SQLite habitual de CodosBrain (`data/codosbrain.sqlite`), en tablas propias `pappy_records`, `pappy_writes` y `pappy_history`. La base de pruebas está separada y no se importa a la base habitual.
- Las escrituras tienen versiones, historial, validación de referencias y transacciones atómicas. Una solicitud repetida conserva su identidad incluso si se pierde la respuesta; los conflictos no deben sobrescribir un borrador silenciosamente.
- Archivar conserva los datos y permite restaurarlos. No hay borrado definitivo. Los acuerdos aceptados mantienen su contenido y admiten anexos.
- Los adjuntos se guardan localmente; se admiten imágenes PNG/JPEG/WebP/GIF y PDF, hasta 800 KB por archivo. Algunos controles de fotos mantienen el límite original de 500 KB. No se aceptan URLs externas de adjuntos. Los PDF protegidos o incompatibles pueden requerir descarga y apertura local.
- «Registrar como» es atribución local, **no autenticación ni firma verificada**. No hay cuentas remotas, invitaciones, sincronización entre dispositivos ni verificación de identidad de la otra persona. No declarar esta implementación multiusuario segura.
- No hay Firebase, IA de recetas, asistente de Pappy, notificaciones push ni envío a servicios externos. La planificación de recetas es manual. La exclusión del chat de Pappy no elimina el chat existente de CodosBrain.
- Los festivos incorporados del código original corresponden a Colombia en 2026. No se garantiza cobertura de otros años.
- El calendario de Pappy usa el mismo componente visual del calendario general; sus registros pertenecen al perfil familiar y no se sincronizan con Google ni se importan automáticamente a las otras secciones.

La app sigue limitada a `127.0.0.1`. Los endpoints `/api/pappy/*` heredan las comprobaciones de Host, origen y token local. Esta integración no autoriza despliegue, conexión a producción ni importación de datos personales.

## Desarrollo y comprobación

`npm test`, `npm run typecheck`, `npm run check:ui` y `npm run build`.

Pruebas específicas: `tests/pappy.test.ts`, `pappy-http.test.ts`, `pappy-ui.test.tsx`, `pappy-adapter.test.ts` y `pappy-calendar.test.tsx`. El detalle de resultados y las pruebas reales de navegador están en `IMPLEMENTATION.md`.
