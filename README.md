# CodosBrain — base funcional local

React + TypeScript + Vite, Express y SQLite. Finanzas, agenda, memoria editable, Violeta y motor central conectado al chat web, con consultas y propuestas de acción mediante Gemini. Ejecución local por defecto. Primera fase de producción: login privado opcional en local y obligatorio en modo producción, sesiones revocables y configuración validada. No está desplegada ni lista para publicar datos personales hasta completar los pendientes de [producción](docs/PRODUCTION.md).

## Instalación desde GitHub

Con Node.js >=22.13 y Git instalados:

```powershell
git clone https://github.com/BrianCodos/codosbrain.git
cd codosbrain
npm ci
npm run build
npm start
```

Abrir http://127.0.0.1:3030. El repositorio contiene código, pruebas y documentación técnica; no incluye bases, archivos personales, credenciales ni importadores puntuales con cifras privadas. La primera ejecución crea una base vacía. Pappy se encuentra en la barra principal: [funciones y límites](docs/PAPPY_INTEGRATION.md).

## Arranque en PowerShell

Desde `C:/Users/brian/CodosBrain/10_app`:

```powershell
$env:PATH = (Join-Path $PWD ".tools/node") + ";" + $env:PATH
node --version
npm run build
npm start
```

Abrir **http://127.0.0.1:3030**. `localhost` no es un alias permitido por las guardas: usar exactamente 127.0.0.1. No iniciar dos servidores en el mismo puerto. Ctrl+C detiene el proceso.

Si la resolución de npm falla:

```powershell
& ./.tools/node/node.exe ./.tools/node/node_modules/npm/bin/npm-cli.js start
```

El PATH anterior sigue siendo necesario para los subprocesos de npm. Las dependencias y `package-lock.json` ya están instalados; no se necesita red. Runtime verificado: **Node v22.23.2**. Requisito declarado >=22.13; `node:sqlite` emite advertencia experimental en el runtime verificado.

## Desarrollo y comprobaciones

```powershell
npm run dev
npm test
npm run typecheck
npm run build
npm run smoke
```

- `dev`: Express y Vite middleware en un único origen 127.0.0.1:3030, sin proxy ni servidor público adicional.
- `test`: TypeScript compila a `.test-data/compiled`, luego Node ejecuta los tests; evita el fallo de `tsx` del sandbox.
- `smoke`: inicia procesos propios en 127.0.0.1:3032, usa una nueva base sintética en `.test-data/`, verifica HTTP y reinicio, y detiene esos procesos. Requiere build previo y puerto 3032 libre. No equivale a una prueba de navegador.
- Cambiar puerto: `$env:PORT = "3031"`; nunca cambiar HOST a una dirección externa. El servidor rechaza cualquier HOST distinto de 127.0.0.1.

## Uso

- **Mis finanzas**: Resumen, Presupuestos, Movimientos, Cuentas, Deudas, Calendario de pagos, Inversiones y Archivados. Formularios locales persistentes. COP enteros sin separadores; máximo por entrada 9223372036854775807, cálculos BigInt. [Alcance y API](docs/MONYMI_INTEGRATION.md).
- **Segunda barra**: opciones propias para cada sección, subsección recordada durante la sesión y borradores conservados al navegar. Navegación bloqueada durante el guardado.
- **Memoria**: crear texto y procedencia; seleccionar Editar memoria para corregir. Las versiones impiden sobrescribir una edición concurrente sin recargar.
- **Recordatorios**: calendario mensual y agenda, eventos propios con hora o día completo, edición, archivo y restauración. Los propios se guardan en SQLite; los de Google se consultan con permisos de lectura y se distinguen por origen. Horario de visualización: America/Bogota.
- **Mi espacio → Conversación**: motor central con búsqueda de registros y memoria, propuestas de recuerdos, eventos, ingresos/gastos y suscripciones. Confirmar cada propuesta aplica el cambio; los reintentos no lo duplican. Activar en **Configuración → Mi cerebro**, después de configurar Gemini en Apps conectadas. Los comandos `/ayuda`, `/gastos`, `/memoria`, `/finanzas` y `/inicio` siguen funcionando sin proveedor. [Arquitectura, activación y límites](docs/CENTRAL_AGENT.md).
- **Actualizar datos** vuelve a leer SQLite. Las confirmaciones aparecen después del guardado y la lectura posterior.

El formulario explícito es una solución de esta etapa; no resuelve la política definitiva de confirmación.

## Datos y límites

La base vacía se crea al iniciar en `data/codosbrain.sqlite`. Los tests conservan sus fixtures únicamente en `.test-data/`; nunca se importan a la base normal. `CODOS_DB` permite otra ruta dentro del workspace para pruebas. SQLite y sus archivos WAL deben permanecer juntos mientras el servidor está activo.

No hay credenciales por defecto ni conexiones bancarias. El servidor valida Host y Origin, exige token CSRF en escrituras, no habilita CORS y envía CSP. El modo local sin `CODOS_PASSWORD_HASH` **no autentica al usuario** y solo escucha en loopback. La preparación de acceso privado y las condiciones para producción se describen en [PRODUCTION.md](docs/PRODUCTION.md); no publicar un túnel del modo local. Datos generales en disco sin cifrar y backups automáticos pendientes. Propietario fijo `local` en consultas, no seguridad multiusuario certificada. Gmail, Calendar, Gemini y la configuración Telegram tienen autorizaciones y límites propios descritos en sus documentos.

La pestaña guarda temporalmente contenido y clave de una operación pendiente en sessionStorage para reintentar sin duplicar tras pérdida de respuesta. Se retira al confirmar la lectura posterior. No es recuperación completa de borradores ni sincronización en tiempo real. Si una corrección de memoria pierde su respuesta, actualizar y seleccionar de nuevo la memoria antes de editar.

Inversiones incorpora las seis posiciones autorizadas desde capturas, cantidades fraccionarias exactas y cotizaciones/historial públicos. Actualiza cada cinco minutos mientras el servidor local esté encendido; conserva fuente, fecha de mercado y copia de referencia. [Funcionamiento y límites](docs/INVESTMENTS.md).

Aplazados para el despliegue: backups automáticos/restauración, gestión de secretos y OAuth web, receptor Telegram y validación real de HTTPS. El acceso privado está implementado, pero el sistema no tiene seguridad multiusuario. No hay paridad total con Monymi; los documentos específicos de cada módulo describen las funciones y límites vigentes.

Resultados reales y limitaciones de verificación: [IMPLEMENTATION.md](IMPLEMENTATION.md), [docs/TDD.md](docs/TDD.md). La autorización posterior permite verificar CodosBrain local en navegador; Recordatorios se verificó en escritorio el 2026-11-26. La conexión real con Google sigue pendiente de configurar un cliente OAuth y autorizar la cuenta.

## Activar Google Calendar en Recordatorios

1. En [Google Cloud](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com), crea o selecciona un proyecto y habilita **Google Calendar API**.
2. Configura Google Auth Platform: nombre de aplicación, correo de contacto y audiencia. Si usas audiencia externa en modo de prueba, añade tu correo como usuario de prueba.
3. Crea un cliente OAuth de tipo **Aplicación de escritorio**. No uses una API key ni un cliente web. Google permite el retorno de escritorio por loopback a `http://127.0.0.1:3030/api/google/callback`; CodosBrain usa el puerto en el que se ejecuta. [Flujo oficial de escritorio y PKCE](https://developers.google.com/identity/protocols/oauth2/native-app).
4. Abre CodosBrain → **Recordatorios → Google Calendar**. Introduce el ID y el secreto del cliente directamente en el formulario local y guarda. No los pegues en un chat ni los incluyas en Git.
5. Pulsa **Conectar con Google**, elige tu cuenta y acepta los permisos de lectura de eventos y lista de calendarios. El retorno abre esta sección. Una autorización cancelada o incompleta muestra error, sin anunciar conexión.
6. En Calendario o Agenda, selecciona tu calendario principal o uno secundario. La consulta se actualiza al abrir Recordatorios, cambiar mes/calendario o pulsar **Actualizar agenda**; no es una sincronización en segundo plano. Se muestra un calendario Google a la vez junto a los eventos locales.

Se solicitan únicamente `calendar.events.readonly` y `calendar.calendarlist.readonly`. No se crean ni modifican eventos en Google ni se envían eventos propios. [Consulta oficial de eventos](https://developers.google.com/workspace/calendar/api/v3/reference/events/list). Los eventos Google se mantienen solo en memoria de la vista, no en SQLite; un fallo de Google deja disponibles los propios y muestra un aviso. Las pruebas Google usan un transporte sintético explícito, no una cuenta real.

El ID, secreto y tokens se guardan del lado del servidor en `calendar_auth`, dentro de la base local excluida de Git, **sin cifrado de aplicación**. No aparecen en los endpoints de estado/eventos ni en sessionStorage. Desconectar este equipo descarta los tokens activos y conserva el cliente configurado; no elimina calendarios/eventos ni revoca por sí solo el consentimiento en Google. Para revocarlo también, retira CodosBrain en las conexiones de terceros de tu cuenta de Google. La base y su WAL no tienen purga segura de credenciales antiguas.

Si Google rechaza la conexión, comprueba el tipo de cliente, que Calendar API esté habilitada, tu usuario de prueba y ambos permisos. Los permisos de proyectos externos en modo de prueba pueden caducar y requerir reconexión. No hay login productivo, notificaciones del sistema, alarmas con la app cerrada, edición de Google ni creación de recurrencias propias. La integración opcional no habilita conexiones con bancos, correo, Firebase o IA.

Mis finanzas utiliza componentes originales de Monymi adaptados al almacenamiento local y al tema CodosBrain. Consulta docs/MONYMI_INTEGRATION.md para la correspondencia por pantalla y las diferencias funcionales pendientes. No hay sincronización con Monymi en producción.

