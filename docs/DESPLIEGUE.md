# Publicar el frontend de Bajo Cero

Configuración preparada para un Web Service Node en Render, manteniendo Next.js y sus rutas de servidor. El backend existente se conserva en su servicio actual. `render.yaml` declara únicamente el frontend y utiliza el plan gratuito.

## Repositorio

Remoto encontrado: `https://github.com/ProyectosssUnivalleee/Proyecto_integrador_II_agua.git`. Rama local: `dev`.

No publicar `.env.local`, `node_modules`, `.next` ni credenciales. El único lockfile de publicación es `package-lock.json`. No hace falta subir PostgreSQL, copias de la base de datos ni las herramientas temporales de `D:\bajocero\tmp`.

Antes de publicar:

```powershell
npm.cmd run test:sprints
npm.cmd run lint
npm.cmd run build
git status
```

Después de autenticar GitHub y comprobar que la rama remota no contiene cambios pendientes de integrar:

```powershell
git push origin dev
```

Si el push indica que el remoto avanzó, recuperar e integrar esos cambios antes de reintentar. No usar force push.

## Render

Conectar la cuenta de Render y dar acceso al repositorio. Crear un Blueprint desde `render.yaml` usando la rama `dev`, o un Web Service con estos valores:

| Campo | Valor |
| --- | --- |
| Runtime | Node |
| Rama | `dev` |
| Root Directory | Vacío: `package.json` está en la raíz del repositorio |
| Build | `npm ci --include=dev && npm run test:sprints && npm run build` |
| Start | `npm run start -- --hostname 0.0.0.0 --port $PORT` |
| Health check | `/api/salud` |
| Plan | Free |
| `NODE_VERSION` | `24` |
| `NEXT_PUBLIC_API_URL` | `https://proyectointegrador2026-2.onrender.com` |
| `NEXT_TELEMETRY_DISABLED` | `1` |

El nombre puede cambiarse si ya existe otro servicio con ese nombre. No seleccionar un servicio backend existente para reemplazarlo. La URL pública definitiva la devuelve Render después de crear el servicio; no se considera desplegado hasta que indique éxito.

Este proyecto necesita un Web Service: no usar Static Site ni `next export`, porque login, cookies, sesión y proxy de API ejecutan código de servidor.

## Comprobar el despliegue

1. Abrir `/api/salud`: debe responder `estado: ok` y `servicio: bajo-cero-frontend`.
2. Abrir `/`, `/catalogo` y `/panel/demo`; revisar imágenes, video y navegación.
3. Visitar `/checkout` sin sesión: debe enviar al login.
4. Iniciar sesión con una cuenta real del equipo: comprobar cookies, vuelta a la landing o acceso al panel según el tipo de cuenta.
5. Probar las operaciones autorizadas de roles y empleados; recargar para confirmar persistencia en Render.

Las sesiones actuales se guardan en la memoria del servidor Next durante hasta ocho horas. Reiniciar/redeployar o suspender el servicio obliga a ingresar otra vez. Mantener una sola instancia mientras se conserva ese almacenamiento. No se recomienda trasladar esta implementación sin cambios a funciones serverless con múltiples instancias.

Documentación oficial consultada:

- https://render.com/docs/deploy-nextjs-app
- https://render.com/docs/blueprint-spec
- https://render.com/docs/node-version
- https://render.com/docs/web-services#port-binding
