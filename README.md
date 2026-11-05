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

La página inicial es provisional. Acuerden las rutas antes de enlazarlas. Para PB-39, confirmen con backend la sesión y la respuesta de POST /api/auth/login y GET /api/auth/contexto. La API debe validar los permisos de las operaciones protegidas.

## Trabajo en equipo

Sube la base a main. Crea una rama por ticket, por ejemplo feat/pb-41-registro-empleados, y abre un pull request hacia main. Antes de abrirlo, ejecuta npm.cmd run lint y npm.cmd run build.
