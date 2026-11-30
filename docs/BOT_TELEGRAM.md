# Configuración del bot de Telegram

## Alcance disponible

Configuración → Bot permite guardar nombre local, token de BotFather, ID del usuario autorizado, ID de su chat privado y zona horaria. Los IDs pueden quedar ambos vacíos durante la preparación; para completar el acceso deben ser positivos e iguales. Esta versión configura un canal personal, no grupos ni canales públicos.

Guardar no conecta un receptor ni transmite datos a Telegram. El botón Verificar token con Telegram consulta exclusivamente `getMe`, guarda la identidad devuelta y la fecha de verificación. Se requiere guardar los cambios antes de verificar. Una verificación correcta acredita el token del bot, no la titularidad del chat ni permisos operativos de administración de CodosBrain.

La recepción de mensajes, el envío de respuestas, el procesamiento de comandos desde Telegram y las notificaciones están pendientes de implementación. No hay botón de activación que simule estas capacidades. La UI muestra su estado por separado. Gmail/Gemini y las instrucciones de Mi cerebro conservan sus flujos existentes.

## Parámetros

| Parámetro | Comportamiento |
| --- | --- |
| Nombre en CodosBrain | Etiqueta local, máximo 64 caracteres; no cambia el perfil remoto. |
| Token de BotFather | Campo de contraseña; vacío al editar conserva el token anterior. |
| ID del usuario autorizado | ID numérico personal para preparar la futura restricción del receptor. |
| ID del chat privado | Debe coincidir con el usuario en este modo personal. |
| Zona horaria | Identificador IANA válido; America/Bogota por defecto. Se usa para presentar la verificación. |
| Usuario e ID del bot | Se obtienen de getMe, no se aceptan como identidad confiable desde el formulario. |

## Implementación y privacidad

- `shared/bot-settings.ts`: contrato público, parámetros y estado.
- `server/telegram-settings.ts`: validación, configuración y verificación con timeout de diez segundos; API remota fija, sin redirects, errores saneados sin URL/token ni texto remoto.
- `server/connectors-store.ts`: entrada telegram-bot cifrada con AES-256-GCM, reutilizando el almacén de conexiones y su clave local .connectors-key. Respaldar base y clave juntas. Quien accede a ambas puede descifrar el contenido; no es una bóveda externa.
- `GET /api/bot`: devuelve parámetros, presencia de token e identidad verificada; nunca devuelve el token.
- `POST /api/bot`: escritura con versión optimista; no hace llamadas externas. Token nuevo invalida la verificación anterior.
- `POST /api/bot/verify`: solo getMe. Rechaza resultados si cambió la configuración mientras se verificaba. Un fallo descarta la identidad verificada anterior y permite reintentar.
- Las rutas heredan validación de Host/Origin, CSRF local y no-store. El formulario no guarda el token en localStorage/sessionStorage y lo limpia tras persistir. No se registran credenciales en logs.

## Preparación

1. Crear un bot con /newbot en BotFather.
2. Pegar el token directamente en la app, guardar y verificar.
3. Completar los IDs privados y la zona horaria, y guardar los parámetros.
4. Implementar después el receptor con validación de usuario/chat, idempotencia, cola y control explícito de envío antes de habilitar operaciones remotas. No desplegar la app actual fuera de 127.0.0.1.

Fuentes oficiales consultadas el 30 de noviembre de 2026: [Telegram Bot API, getMe](https://core.telegram.org/bots/api#getme) y [BotFather](https://t.me/BotFather).
