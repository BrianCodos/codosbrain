# Estado de implementación

Edición pública del registro técnico. El historial detallado anterior, que incluye cifras personales de importaciones y pruebas, se conserva únicamente en data/pre-publication/IMPLEMENTATION.md, excluido de Git.

## Funcionalidad local

- Finanzas: presupuestos, movimientos, cuentas, deudas, obligaciones, inversiones y archivados; adaptación local de Monymi.
- Agenda y recordatorios, memoria editable con procedencia, información y documentos.
- Sistema Marfil compartido, navegación contextual, tablas y calendario reutilizables, temas claro y oscuro.
- Configuración de Google Calendar, Gmail/Gemini y Telegram. Requiere credenciales y autorización explícita para servicios externos. Telegram solo configura y verifica: no recibe ni envía mensajes.
- Pappy: perfiles, calendario de cuidado, salud, comidas y recetas manuales, recordatorios, documentos/PDF, acuerdos/anexos, contactos y archivo recuperable. Sin chat de Pappy, Firebase ni sincronización remota. Ver [alcance](docs/PAPPY_INTEGRATION.md).

## Validación del 2026-11-30

- 111 pruebas automáticas aprobadas, typecheck, build y check:ui correctos antes de preparar la publicación.
- TDD de Pappy por cortes: almacén inexistente, API 404, navegación ausente, aislamiento de rutas, reintentos y conflictos, recordatorios vacíos y calendario compartido; fallos observados y corregidos antes de los resultados verdes.
- Navegador real local con base sintética separada: creación de perfil, recordatorio persistente, cita/medicamento, asignación de responsable, acuerdo/anexo, visor PDF y archivo/restauración. Revisión clara/oscura y móvil sin overflow horizontal. El visor inicial por iframe fue sustituido por PDF.js tras detectar que no mostraba el documento.
- Servidor normal restaurado en 127.0.0.1:3030, con base habitual sin fixtures Pappy. No se migraron datos de producción.
- Persiste aviso de tamaño del chunk principal de Vite; Pappy y PDF se cargan bajo demanda.

## Límites

App local sin autenticación productiva ni aislamiento multiusuario certificado. No publicar el servidor, crear túneles ni tratar la selección de responsable como verificación de identidad. No hay paridad total con los servicios de nube originales. Los festivos heredados de Pappy cubren Colombia 2026. Los adjuntos son locales, con límites de tamaño; no se verificaron todos los PDF protegidos.

## Preparación del repositorio público

Se excluyen bases, adjuntos, credenciales, contexto personal de agentes e importadores históricos con importes privados. La documentación pública no contiene los totales personales; los fixtures de inversiones usan cantidades sintéticas. Esta subida de código no despliega ni activa servicios externos.

Tras sustituir los fixtures: npm test vuelve a pasar 111/111, con compilación TypeScript y pruebas HTTP locales. Registro privado de ejecución: .test-data/publication-tests.log. No se modificó el funcionamiento de la aplicación durante esta preparación.
