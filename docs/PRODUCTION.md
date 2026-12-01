# Preparación de producción — primera fase

Actualización 2026-12-01: migración a Render solicitada. Configuración de infraestructura y variables documentada en [RENDER.md](RENDER.md). El servidor admite secretos de proveedores por entorno y la URL HTTPS asignada por Render. El estado remoto y las verificaciones efectivamente realizadas se registran en IMPLEMENTATION.md; esta preparación no implica que el servicio ya esté publicado.

Estado al 2026-11-30: acceso privado y configuración de arranque implementados y comprobados localmente. **No hay despliegue remoto ni certificación de producción completa.** El servidor habitual conserva el modo local sin contraseña en 127.0.0.1; ninguna contraseña personal ha sido configurada por Codex.

## Stack y topología prevista

- Interfaz: React 19, TypeScript, Vite 8; componentes compartidos, tokens Marfil/oscuro, Lucide y Recharts.
- Servidor: Node.js (runtime comprobado 22.23.2), Express 5, TypeScript ejecutado con strip-types.
- Persistencia: SQLite mediante node:sqlite, WAL; una instancia y un propietario. Los documentos y memorias estructurados viven en SQLite. No es una app multiusuario.
- Integraciones existentes: OAuth de Google para lectura Gmail/Calendar y análisis explícito/automático con Gemini según configuración. Telegram recibe y responde texto del usuario/chat privado autorizado mediante polling y el motor central.
- Destino previsto: un servicio Node detrás de HTTPS, con un volumen persistente para la base y sus archivos auxiliares. GitHub conserva el código; GitHub Pages no ejecuta este servidor. No se necesita migrar a PostgreSQL en esta fase; varias réplicas o usuarios exigirían otro diseño.

## Acceso

`npm run auth:password` pide dos veces una contraseña de 14–256 caracteres, sin mostrarla ni recibirla como argumento. Produce un hash scrypt-v1 con salt aleatorio de 16 bytes, N=131072, r=8, p=1. Colocar el resultado **como secreto** `CODOS_PASSWORD_HASH` del servidor; nunca en Git, chats ni bundles. No hay credenciales por defecto, registro público ni contraseña recuperable.

La sesión es un identificador aleatorio de 256 bits; SQLite conserva su SHA-256, el token CSRF, una huella del hash de acceso y vencimiento absoluto de ocho horas. Cambiar el hash invalida todas las sesiones; cerrar sesión revoca la actual. Las sesiones sobreviven al reinicio mientras se conserven la base y el mismo hash. Se conservan como máximo veinte sesiones. Diez intentos por quince minutos por instalación; el límite persiste en SQLite y no depende de cabeceras de IP manipulables. Esta primera versión tiene un límite global: un atacante puede provocar bloqueo temporal del acceso; habrá que complementar con límites del proveedor y monitorización.

En producción, cookie `__Host-codos_session`, Secure, HttpOnly, SameSite=Lax, Path=/ y sin Domain. Lax permite regresar desde OAuth de Google; las escrituras siguen exigiendo Origin exacto y CSRF por sesión. Solo la solicitud de login prescinde del token, manteniendo validación de Origin. Todas las rutas de datos, configuración, archivos de memoria y callbacks OAuth exigen sesión; la pantalla estática de acceso, `/api/session` y `/health` no contienen datos personales. `/health` es una señal de proceso vivo, no una prueba integral de proveedores o restauración.

Referencias utilizadas: [seguridad en Express](https://expressjs.com/en/advanced/best-practice-security/) y [scrypt en Node](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback).

## Variables de arranque

| Variable | Local | Producción |
| --- | --- | --- |
| `NODE_ENV` | ausente/development | `production` |
| `HOST` | únicamente `127.0.0.1` | `127.0.0.1` por defecto; `0.0.0.0` explícito para un contenedor privado detrás del proxy |
| `PORT` | 3030 por defecto | puerto interno 1024–65535 |
| `CODOS_PUBLIC_ORIGIN` | no se usa | obligatorio, HTTPS, sin barra final ni ruta |
| `CODOS_PASSWORD_HASH` | opcional, activa login local | obligatorio, hash válido |
| `CODOS_DB` | `data/codosbrain.sqlite`, dentro del proyecto | obligatorio, ruta en volumen persistente |

El arranque valida la configuración **antes de abrir la base**. Bloquea producción sin origen HTTPS, sin hash o sin ruta de datos; bloquea `--dev` en producción y ejecución estática sin build. El código valida la ruta configurada, pero no puede comprobar que el proveedor haya montado realmente un disco persistente: verificarlo en infraestructura antes de publicar.

Para probar el acceso local, definir únicamente `CODOS_PASSWORD_HASH` y usar `npm start`. No modificar HOST ni publicar un túnel. La contraseña definitiva la elige y configura Brian desde una terminal propia con el comando anterior.

Para un futuro despliegue: `npm ci` → `npm run build` → `npm start`, con las variables de producción configuradas en el alojamiento. Un proxy debe terminar TLS, conservar Host y aislar el puerto HTTP interno. Express no confía en X-Forwarded-Host/For ni habilita CORS. No servir `data/` ni la raíz del repositorio: solo `dist/` es estático. El servidor debe tener una sola réplica mientras utilice SQLite y trabajadores internos.

## Pendientes obligatorios antes de publicar datos personales

1. Elegir/configurar el alojamiento, HTTPS y volumen; verificar permisos de archivos y persistencia tras redeploy. No se creó ningún recurso de pago.
2. Copias automáticas consistentes de SQLite, restauración ensayada y retención fuera de la instancia. No copiar solo el archivo .sqlite mientras WAL esté activo. Conservar la clave `*.connectors-key` junto con un respaldo protegido; perderla impide descifrar Gmail/Gemini/Telegram. La base general y el almacenamiento heredado de Calendar no están cifrados por la app. Falta unificar/proteger Calendar y separar la gestión de secretos del volumen de datos.
3. Configurar un cliente OAuth web con los callbacks HTTPS `/api/gmail/callback` y `/api/google/callback`. La documentación y formularios actuales describen clientes de escritorio: deben adaptarse y probarse antes de activar Google online. No reutilizar sin más la configuración loopback.
4. Comprobar el flujo real HTTPS, flags de cookies en navegador, cambios de contraseña, recuperación operativa y expiración tras despliegue. Las pruebas actuales usan loopback y un origen HTTPS sintético en HTTP interno; no son prueba de TLS real.
5. Revisión de dependencias, logs/alertas sin datos sensibles, política de actualización y seguimiento de disponibilidad. La CI añadida hace typecheck, tests, check:ui, build y smoke con datos sintéticos; todavía no se ha ejecutado en GitHub.
6. Telegram: mantener una única instancia receptora, vigilar el estado operativo y los reintentos. Ver BOT_TELEGRAM.md para alcance y límites; token verificado no acredita por sí solo una respuesta entregada.
7. Reducir carga inicial del frontend: el bundle principal sigue excediendo 500 kB. No se mezcló esa refactorización con el control de acceso.

No ejecutar push, crear servicios, migrar datos personales ni activar integraciones como consecuencia automática de esta preparación. La publicación es un paso posterior.
