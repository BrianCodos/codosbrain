# Despliegue privado en Render

Destino solicitado: proyecto CODOSBRAIN, entorno Production. Una instancia Node 22.23.2 en Virginia, disco de 1 GB montado en `/var/data`, SQLite en `/var/data/codosbrain.sqlite`. El disco implica una interrupción breve al desplegar. Coste base consultado el 1 de diciembre de 2026: 7 USD/mes de cómputo + 0,25 USD/mes de disco; IA, excedentes e impuestos aparte.

`render.yaml` documenta la configuración reproducible. Para un servicio creado desde Dashboard, **Environment del servicio es la fuente de verdad de sus secretos**; no aplicar además un Blueprint que cree otro servicio. Los cambios de variables necesitan un nuevo despliegue. Autodeploy desactivado en la primera migración para controlar la versión publicada.

## Variables

| Variable | Valor o acción |
| --- | --- |
| `NODE_VERSION` | `22.23.2` |
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `CODOS_DB` | `/var/data/codosbrain.sqlite` |
| `CODOS_PASSWORD` | Contraseña privada de acceso de 14–256 caracteres. El servidor calcula scrypt antes de arrancar; no la devuelve al cliente ni la guarda en SQLite. Este modo cierra las sesiones al reiniciar. |
| `CODOS_PASSWORD_HASH` | Alternativa a la contraseña: ejecutar `npm run auth:password` localmente y pegar el hash en Render. Tiene prioridad y permite conservar sesiones tras reiniciar. Sin contraseña o hash válido el servidor no arranca. |
| `CODOS_CONNECTORS_KEY` | 32 bytes aleatorios codificados en base64, generados por Render. Conservarla como secreto estable; cambiarla impide abrir los tokens cifrados existentes. |
| `GEMINI_API_KEY` | Clave del proyecto propio; vacía hasta configurarla. |
| `GEMINI_PAID_PROJECT` | `false` inicialmente; cambiar a `true` solo para una clave de un proyecto de pago. |
| `GOOGLE_CLIENT_ID` | Cliente OAuth de tipo aplicación web; vacío hasta configurarlo. |
| `GOOGLE_CLIENT_SECRET` | Secreto del mismo cliente; configurar junto con el ID. |
| `TELEGRAM_BOT_TOKEN` | Token de BotFather; vacío hasta configurarlo. No inicia un receptor de mensajes. |
| `CODOS_PUBLIC_ORIGIN` | Opcional si se usa la URL onrender.com: se obtiene de `RENDER_EXTERNAL_URL`. Para dominio propio, indicar su origen HTTPS sin barra final. |

Render proporciona `PORT`; no es necesario fijarlo. Ningún secreto lleva prefijo `VITE_` ni se incorpora al frontend. Los secretos de proveedor por entorno prevalecen sobre la configuración local; la app rechaza cambiar a otro cliente/token/clave desde el formulario mientras lo administra Render. Guardar claves no activa el agente ni el procesamiento automático.

Con OAuth por entorno, Gmail y Calendar usan almacenes cifrados independientes. Los tokens permanecen vinculados al ID de cliente, y el secreto del cliente no se persiste al guardar tokens. Las configuraciones locales antiguas se conservan intactas. Los tokens no migran automáticamente de un cliente de escritorio a uno web.

## Google

Habilitar Gmail API y Calendar API en el proyecto de Google. Registrar las dos URI exactas con el host real de la aplicación:

- `https://HOST/api/gmail/callback`
- `https://HOST/api/google/callback`

Después de iniciar sesión en la app, autorizar cada conexión desde su sección. No copiar tokens OAuth locales al repositorio ni activar procesamiento automático antes de comprobar la configuración.

## Migración de datos y verificación

La primera publicación de código crea una base vacía en el disco. La base personal y documentos permanecen locales hasta una transferencia controlada. Antes de trasladarlos: detener escrituras, generar un respaldo consistente con SQLite, verificar integridad, conservar una copia local y respaldar las claves asociadas. No copiar solo el `.sqlite` activo sin considerar WAL ni sobrescribir una base remota con datos.

Comprobar `/health`, `/api/session` sin sesión, rechazo 401 de `/api/state`, acceso HTTPS con cookie Secure/HttpOnly, reinicio con persistencia, copia y restauración. `/health` verifica proceso, no proveedores. Telegram todavía requiere implementar el receptor y sus permisos.

Referencias oficiales: [variables](https://render.com/docs/configure-environment-variables), [discos](https://render.com/docs/disks), [precios](https://render.com/pricing), [Blueprint](https://render.com/docs/blueprint-spec).
