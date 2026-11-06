# BajoCero Frontend

Despliegue solicitado: Vercel para el frontend y Render para la API existente. Ver [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md) y [vercel.json](vercel.json). [render.yaml](render.yaml) queda como alternativa. La publicación necesita acceso autorizado al repositorio y a Vercel.

## Tienda y panel integrados

La web anterior de `D:\Bajo Cero Web.zip` se adaptó a este proyecto. Los logos, video y fotografías originales están en `public/tienda`. No se copiaron sus credenciales, scripts de base de datos ni la integración anterior con Supabase. La aplicación conserva Next.js, React y TypeScript sin añadir dependencias.

- `/`: tienda pública con portada, video y accesos.
- `/catalogo`: búsqueda, filtros, orden y cantidades; no requiere sesión.
- `/carrito` y `/checkout`: selección persistida en el navegador y resumen antes de continuar.
- `/login`: cuenta del cliente; `/login?tipo=empleado`: cuenta del personal. Las credenciales se envían a la API de Render. El backend determina los permisos; el usuario no elige un rol.
- `/panel`: panel con logo y fuentes de la tienda, modos claro/oscuro, consulta paginada de empleados, alta, desactivación/reactivación y vigencias. Incluye creación/edición de roles y selección de permisos. Las acciones se envían a Render mediante un proxy limitado al contrato de personal.
- `/cuenta`, `/compras` y `/pedidos`: datos del cliente recibidos al iniciar sesión e historiales propios consultados en Render.
- `/panel/demo`: las mismas pantallas de empleados y roles con un adaptador local. Datos ficticios persistidos en sessionStorage; no consulta ni modifica Render.
- `/auth/login` y `/auth/registro`: compatibilidad con los accesos de la web anterior.

La portada conserva el video original de la web anterior (`public/tienda/portada.mp4`), con reproducción en silencio, bucle y control de pausa. El explorador interactivo permite alternar agua, saborizadas, hielo y pulpas; también admite flechas, Inicio y Fin desde el teclado. Las entradas al recorrer la página y el movimiento con el puntero respetan la preferencia de movimiento reducido. En ese caso el video queda en pausa y se muestra su imagen de portada.

El selector claro/oscuro está en la cabecera de toda la tienda. La elección usa `bajocero-tema` y se restaura al abrir el sitio; las pantallas de cuentas y el panel conservan además su control de tema. La marca ahora usa el PNG transparente del proyecto anterior: `public/marca/logo-original.png` conserva el archivo fuente, y `marca.tsx` recorta únicamente su margen de presentación mediante un viewBox SVG. No se sustituye por una tipografía parecida. En claro mantiene los colores; sobre video y en oscuro las letras se muestran blancas, preservando los colores del símbolo. El recorte deja un margen de seguridad para no cortar los trazos.

La marca tiene una versión ligera para navegación (60 KB) y otra para la portada (139 KB); el original no se redibuja. Las fotografías se recuperaron de la extracción del PDF y se guardaron como WebP sin pérdida antes de la entrega responsive de Next Image. La entrega de producto usa calidad 85 y tamaños adaptados a las columnas. El explorador limita las ampliaciones según las dimensiones de origen: una foto pequeña no obtiene detalle adicional por aumentar la compresión o el tamaño.

La imagen de espera del video pasó de 1.682.929 a 89.576 bytes. El video conserva su archivo original, respeta ahorro de datos y movimiento reducido, se pausa cuando queda fuera de pantalla o se oculta la pestaña y no revoca la pausa elegida por el usuario. Los efectos del puntero se limitan a una actualización por fotograma y se cancelan al salir. Hay un enlace de salto al contenido para navegación por teclado.

### Interacciones de tienda

El botón de carrito de la cabecera abre un panel lateral. Al agregar desde el catálogo, destacados o pulpas, se abre el panel con las cantidades y el subtotal persistidos. Los botones muestran temporalmente "Agregado" y el contador responde al cambio. La vista rápida permite revisar la foto, presentación, precio y descripción antes de agregar. Se usa un único diálogo nativo, con Escape, cierre por fondo y retorno de foco; el scroll de la página se restaura al cerrarlo. Los mensajes de error aparecen dentro del diálogo si hay uno abierto.

La cabecera se compacta al pasar su marcador, usando IntersectionObserver. Las categorías tienen una transición breve y las seis pulpas cuentan con un selector accesible por teclado. Sus fotos originales se entregan con calidad 90, sin redibujar envases ni etiquetas. Los precios y fotografías siguen sujetos al alcance documentado más abajo.

La tienda y las pantallas de cuenta usan Manrope para lectura y Fraunces para titulares, alojadas localmente en `src/app/tienda/fuentes` junto con sus licencias OFL. Se conservan los nombres y los textos de la empresa. Estos estilos se aplican a la tienda y formularios de cuenta; no rediseñan el dashboard. Las mejoras del dashboard se acordarán por separado.

Para arrancar una instalación existente: `npm.cmd run dev` y abrir http://localhost:3000. No ejecutar instalaciones de npm y pnpm simultáneamente en la misma carpeta. Este checkout también contiene un lockfile de pnpm; si se decide reinstalar con pnpm, mantener ese gestor durante toda la instalación.

### Alcance de la conexión

La API configurada es `NEXT_PUBLIC_API_URL`. El login sigue el contrato de la UI de referencia del backend: devuelve `tipo`, `usuario`, `nombre`, `empleado.empleadoId` o `cliente.clienteId`, `roles` y `permisos`. Las consultas posteriores envían `X-Empleado-Id` o `X-Cliente-Id` desde el servidor. No se confía en un rol elegido en la interfaz.

La aplicación guarda la identidad mínima en una cookie HttpOnly cifrada y autenticada con AES-256-GCM durante un máximo de ocho horas. Requiere `SESSION_SECRET` privada, aleatoria y estable entre instancias. La sesión puede leerse desde distintas funciones de Vercel sin un Map en memoria. Los permisos no se guardan en la cookie: se consultan en Render antes de cada operación del personal y al abrir el panel. Cerrar sesión elimina la cookie del navegador; la revocación global de sesiones copiadas antes del cierre requiere soporte del backend o almacenamiento compartido. Rotar SESSION_SECRET invalida todas las cookies de este frontend.

El catálogo público utiliza 24 presentaciones y precios transcritos del PDF oficial de Bajo Cero suministrado por el usuario. Las fotografías y el logo se extrajeron del documento, conservando su aspecto; están en `public/catalogo-oficial`, junto a una copia del PDF. `src/app/tienda/datos.ts` conserva la página fuente de cada producto. Las recargas y los envases nuevos se distinguen en el precio y la descripción. El precio de cada pulpa es Bs 8, excepto maracuyá, Bs 9, según el documento.

El catálogo no consulta existencias ni sincroniza cambios con el catálogo de demostración del panel. Los pedidos nuevos, cobros, envío y descuentos por volumen quedan pendientes de sus endpoints; checkout muestra esta condición y no simula una confirmación. El historial sí consulta los pedidos existentes de la cuenta autenticada. La vigencia de los precios del PDF requiere confirmación comercial.

Validación: compilación de producción, ESLint, respuestas HTTP de las rutas y pruebas locales con API simulada para destinos por tipo de cuenta, rechazo de respuestas inválidas, cierre de sesión y persistencia del carrito. El ingreso con credenciales reales y el registro de empleados necesitan validación con una cuenta autorizada del equipo; no se crearon registros de prueba en la API.

## Notas de la base del Sprint 3

El reparto de tickets siguiente se conserva como referencia. Para el comportamiento integrado actual, consultar las rutas y el alcance descritos arriba.

## Ejecutar en Windows

Requiere Node.js 24. Desde esta carpeta, en PowerShell:

```powershell
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev
```

Antes del primer login, generar una clave privada y colocarla como `SESSION_SECRET` en `.env.local` (nunca subirla al repositorio). El comando de generación está en `.env.example`.

Abre http://localhost:3000. Guarda el package-lock.json que genere la primera instalación en el commit inicial. Tras clonar con el lockfile disponible, usa npm.cmd ci.

La URL base del backend está en NEXT_PUBLIC_API_URL. Las variables NEXT_PUBLIC son visibles en el navegador. Guarda credenciales y tokens fuera del repositorio. El archivo .http con ejemplos se consulta por separado.

## Reparto y rutas propuestas

| Ticket | Responsable | Punto de integración |
| --- | --- | --- |
| PB-37 | DA | Landing en / con enlace a /registro |
| PB-38 | DA | Panel de cuentas en /panel?vista=empleados |
| PB-40 | DA | Gestión de roles y permisos en /panel?vista=roles |
| Autorregistro (PB-43 en la captura) | JC | /registro para particular o empresa. POST /api/clientes/autorregistro |
| PB-41 | JC | /panel/empleados/nuevo. GET /api/roles y POST /api/empleados con un rol seleccionado |
| PB-39 | JC | Menú, acciones y acceso a rutas del panel según los permisos del empleado |

La portada integra la tienda y el acceso diferenciado para clientes y personal. POST /api/auth/login establece el contexto usado en el panel. GET /api/auth/contexto actualiza el menú al abrir el panel y verifica los permisos vigentes antes de cada operación del proxy. Render sigue siendo responsable de la autorización definitiva.

## Trabajo en equipo

Sube la base a main. Crea una rama por ticket, por ejemplo feat/pb-41-registro-empleados, y abre un pull request hacia main. Antes de abrirlo, ejecuta npm.cmd run lint y npm.cmd run build.

## Demo de PB-39 y conexión con la tienda

La demo se abre desde el enlace explícito de demostración en el login del personal o directamente en /panel/demo. Su selector cambia entre Administrador, Gerente y Vendedor. Permite ensayar alta, cambios de estado y configuración de roles usando las mismas pantallas del panel real. El adaptador no guarda contraseñas. La etiqueta de simulación permanece visible. El catálogo y los clientes de prueba de la compañera se conservan separados de los datos reales.

La landing y el catálogo son públicos. El carrito se conserva al iniciar sesión. Tras autenticar al cliente se abre la landing o se vuelve a checkout si venía de allí. La navegación ofrece Carrito, Historial de compras, Mis pedidos y Mis datos. Checkout exige cuenta cliente. El autorregistro ofrece volver al login; el acceso depende del estado de la cuenta en el backend.

## Integracion del directorio de empleados

La tabla de cuentas usa GET /api/empleados con texto, estado, pagina y tamano, y muestra la paginación real del servidor. El filtro por rol se aplica a la página recibida y se indica en pantalla porque ese filtro no está expuesto en el contrato de referencia. El detalle consulta roles, vigencias y permite asignar o finalizar roles si la API otorga roles.asignar. Reactivar no restaura vigencias cerradas.

El alta real usa GET /api/roles para el selector y POST /api/empleados con nombres, apellidos, ci, nombreUsuario, contrasena, contacto opcional y roles: [{ rolId }]. Las dos llamadas requieren el contexto autorizado del empleado. Los perfiles de demostracion son independientes de esa sesion.

## Verificación y presentación del Sprint 3

El panel conserva su estructura al cambiar de sección: la URL se actualiza con History API y Next sincroniza los parámetros, sin volver a renderizar la página completa en el servidor. El contexto de permisos se actualiza en segundo plano y cada operación sigue validándose en el proxy. Las lecturas de contexto y datos se preparan en paralelo y no se entregan si falta permiso. Una caché en memoria, exclusiva de la instancia abierta del panel, reutiliza GET durante 15 segundos y agrupa solicitudes simultáneas. Las escrituras la invalidan; Actualizar/Reintentar fuerza una lectura nueva. No se guarda ese caché en localStorage ni se comparte entre cuentas.

Las pantallas de acceso/registro comprueban la disponibilidad del servicio con un GET mientras se completa el formulario. El envío distingue la conexión previa de la espera de confirmación y muestra los errores de campos de Render. Un timeout de registro no se reintenta automáticamente: la cuenta podría haberse creado y se ofrece comprobar el acceso antes de repetir la operación. Esta preparación puede reducir la espera percibida de un servicio que arranca al recibir tráfico, pero no elimina demoras internas del backend.

Consultar [docs/PRESENTACION-SPRINT-3.md](docs/PRESENTACION-SPRINT-3.md) para el recorrido, alcance y pendientes de comprobación real. Ejecutar `npm.cmd run test:sprints` para las pruebas controladas de sesión, autorización y adaptador de demostración; `npm.cmd run lint` y `npm.cmd run build` para validación estática y compilación. No se han modificado estados del tablero de Jira.
