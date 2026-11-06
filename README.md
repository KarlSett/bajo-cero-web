# BajoCero Frontend

Base del Sprint 3 con Next.js, App Router, TypeScript, CSS y npm.

## Ejecutar en Windows

Requiere Node.js 20.9 o superior. Desde esta carpeta, en PowerShell:

```powershell
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev
```

Abre http://localhost:3000. Guarda el package-lock.json que genere la primera instalación en el commit inicial. Tras clonar con el lockfile disponible, usa npm.cmd ci.

La URL base del backend está en NEXT_PUBLIC_API_URL. Las variables NEXT_PUBLIC son visibles en el navegador. Guarda credenciales y tokens fuera del repositorio. El archivo .http con ejemplos se consulta por separado.

## Reparto y rutas propuestas

| Ticket | Responsable | Punto de integración |
| --- | --- | --- |
| PB-37 | DA | Landing en / con enlace a /registro |
| PB-38 | DA | Panel de cuentas en /panel/empleados |
| PB-40 | DA | Gestión de roles y permisos en /panel/roles |
| Autorregistro (PB-43 en la captura) | JC | /registro para particular o empresa. POST /api/clientes/autorregistro |
| PB-41 | JC | /panel/empleados/nuevo. GET /api/roles y POST /api/empleados con un rol seleccionado |
| PB-39 | JC | Menú, acciones y acceso a rutas del panel según los permisos del empleado |

La portada provisional solo contiene accesos para clientes y empleados. Acuerden las rutas antes de enlazarlas. Para PB-39, confirmen con backend la sesión y la respuesta de POST /api/auth/login y GET /api/auth/contexto. La API debe validar los permisos de las operaciones protegidas.

## Trabajo en equipo

Sube la base a main. Crea una rama por ticket, por ejemplo feat/pb-41-registro-empleados, y abre un pull request hacia main. Antes de abrirlo, ejecuta npm.cmd run lint y npm.cmd run build.

## Demo de PB-39 y conexión con la tienda

Desde la portada, usa Acceso empleados para abrir /panel/demo. El selector cambia entre tres perfiles ficticios. El menú y sus vistas consultan códigos de permiso. El administrador abre el formulario de alta en la vista Empleados. El alta valida el formulario en local. Para la integración, reemplazar los permisos simulados por los permisos efectivos de la sesión y conectar cada entrada a su pantalla real. PB-40 administra roles y permisos.

Flujo acordado para clientes. La landing y el catálogo son públicos. Una acción de pedido lleva al login si falta sesión. Tras autenticar al cliente y establecer su sesión, volver a la landing y habilitar Carrito, Historial de compras y Mis datos. El autorregistro lleva al login de cliente. Queda pendiente conectar la sesión real y enlazar esas opciones en la landing de DA.

## Integracion del directorio de empleados

La tabla Empleados recibe filas tipadas. La demo pasa equipoDemo. Al conectar la API, adaptar la respuesta de GET /api/empleados a EmpleadoFila y enviar los filtros que soporte el servidor junto con pagina y tamano. Confirmar con backend los nombres de los filtros y el formato de las respuestas.

El alta real usa GET /api/roles para el selector y POST /api/empleados con nombres, apellidos, ci, nombreUsuario, contrasena, contacto opcional y roles: [{ rolId }]. Las dos llamadas requieren el contexto autorizado del empleado. Los perfiles de demostracion son independientes de esa sesion.
