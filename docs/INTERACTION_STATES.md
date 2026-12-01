# Estados de interacción

## Componentes compartidos

- `Skeleton`: formas decorativas, sin anuncios repetidos para lectores de pantalla.
- `LoadingState`: un solo estado accesible, con variantes lista, formulario, página y gráfico.
- `ChartFrame`: conserva la altura entre carga, contenido y error. Una actualización del mismo rango conserva la gráfica anterior; un rango distinto muestra skeleton hasta tener su historial.
- `useViewMotion`: entrada breve por opacidad al navegar, sin desmontar formularios ni desplazar el contenido. Cancela la animación anterior y respeta movimiento reducido.
- `FamilyLoading`: espera las consultas iniciales de las colecciones familiares; las actualizaciones periódicas conservan el contenido visible.

Colores, espacios y animaciones CSS usan tokens compartidos. Las alturas de gráficos proceden de `chartTheme.height`. No se introducen demoras artificiales para mostrar las animaciones.

## Cobertura

| Área | Tratamiento |
| --- | --- |
| Acceso y arranque | Skeleton hasta comprobar sesión/cargar el espacio; reintento ante fallo inicial |
| Navegación | Entrada por opacidad; contenido dentro del viewport con scroll interno |
| Inversiones | Marco estable, skeleton de historial y porcentaje, pie reservado, protección frente a respuestas obsoletas |
| Resumen | Skeleton en presupuesto, movimientos, agenda y pagos; fallo distinguido de carga |
| Información | Skeleton inicial y error con reintento |
| Calendario | Mes visible; carga dentro de agenda/lista; espacio reservado para estado de sincronización |
| Suscripciones y deudas | Estado de lectura/importación y guardado en el propio componente |
| Configuración | Carga inicial de conexiones, agente, bot, personalidad y memoria; refrescos conservan datos |
| Violeta | Carga de perfiles y colecciones antes de mostrar vacío; archivados con estado inicial |
| Chat y formularios | Espacio de estado reservado, botón ocupado y `aria-busy` |

## Verificación local del 30 de noviembre de 2026

147 pruebas correctas, typecheck, build y comprobación del sistema de UI correctos. Pruebas nuevas cubren geometría del gráfico durante carga, conservación del contenido al actualizar, estados accesibles y liberación de consultas familiares al resolver/cancelar. La prueba de inversiones cubre el cambio de rango con una respuesta pendiente.

Navegador real: recorridas las secciones de finanzas, calendario, suscripciones, Violeta, documentos y configuración; abrir/cancelar formularios; tabla/calendario; acoplar/desacoplar agenda; panel de chat y pantalla completa. Sin errores de consola observados. Inversiones conserva 220 px de gráfico y 498,5 px de tarjeta al cambiar rangos en escritorio. En móvil de 390×844, la tarjeta mide 513,9 px tanto en el rango previo cargado como durante la carga real de tres meses; skeleton visible y sin desbordamiento horizontal (contenido 375/375 px). El gráfico secundario conserva 150 px.

Límites: esta revisión visual no ejecutó operaciones destructivas, OAuth, envíos a Telegram ni llamadas conversacionales de pago. Los estados de esas operaciones se cubren por componentes/pruebas locales, no equivalen a validar cada proveedor externo. Movimiento reducido está implementado, sin emulación visual específica en esta revisión. Continúa el aviso previo de tamaño del bundle principal superior a 500 kB.
