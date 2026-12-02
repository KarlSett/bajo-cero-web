# Publicar el frontend de Bajo Cero

Destino confirmado: frontend en **Vercel**, backend existente en **Render**. `vercel.json` configura la instalación con npm y las pruebas previas al build. `render.yaml` se conserva como alternativa para un servicio Node.

## Vercel — destino solicitado

1. Habilitar el acceso de GitHub al repositorio `ProyectosssUnivalleee/Proyecto_integrador_II_agua` y entrar en la cuenta de Vercel.
2. Importar ese repositorio en un proyecto de Vercel con framework **Next.js** y Root Directory vacío (`./`).
3. Usar Node.js **24.x**. El proyecto declara esa versión en `package.json`.
4. Configurar Production Branch como **dev**, que contiene el trabajo del equipo que se quiere presentar. Esto se configura en el proyecto de Vercel, no en `vercel.json`. Si el equipo decide integrar a otra rama antes de producción, cambiar esa opción al integrar.
5. Añadir estas variables a los entornos donde se probará la web (Production y Preview):

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://proyectointegrador2026-2.onrender.com` |
| `SESSION_SECRET` | Clave aleatoria privada de al menos 32 caracteres, generada para el entorno. Nunca usar un prefijo NEXT_PUBLIC ni subirla al repositorio. |
| `API_KEY` | La misma clave privada que tiene la API en Render. El servidor de la web la envía en `X-Api-Key`; nunca llega al navegador. Sin ella, la API rechaza las llamadas (salvo salud y catálogo). |

La clave no debe regenerarse en cada petición o función. Para generarla localmente, ejecutar el comando indicado en `.env.example` y pegarla únicamente en la configuración privada del proyecto. No enviarla por el chat. `.env.local` ya contiene una clave local ignorada por Git; cada entorno publicado puede utilizar una distinta.

6. Desplegar y esperar el estado **Ready**. La URL definitiva la devuelve Vercel; no se da el despliegue por realizado antes de ese resultado.
7. Ejecutar el recorrido de comprobación que aparece más abajo usando la URL de Vercel.

Las sesiones ya no dependen de la memoria de un proceso: se guardan cifradas en una cookie HttpOnly con autenticación AES-GCM. El panel y el proxy vuelven a consultar permisos en Render. Este ajuste evita que distintas funciones de Vercel pierdan la sesión entre peticiones.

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

## Render — alternativa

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
| `SESSION_SECRET` | Clave privada estable generada por el Blueprint o configurada en el servicio |

El nombre puede cambiarse si ya existe otro servicio con ese nombre. No seleccionar un servicio backend existente para reemplazarlo. La URL pública definitiva la devuelve Render después de crear el servicio; no se considera desplegado hasta que indique éxito.

Este proyecto necesita un Web Service: no usar Static Site ni `next export`, porque login, cookies, sesión y proxy de API ejecutan código de servidor.

## Comprobar el despliegue

1. Abrir `/api/salud`: debe responder `estado: ok` y `servicio: bajo-cero-frontend`.
2. Abrir `/`, `/catalogo` y `/panel/demo`; revisar imágenes, video y navegación.
3. Visitar `/checkout` sin sesión: debe enviar al login.
4. Iniciar sesión con una cuenta real del equipo: comprobar cookies, vuelta a la landing o acceso al panel según el tipo de cuenta.
5. Probar las operaciones autorizadas de roles y empleados; recargar para confirmar persistencia en Render.

Las sesiones cifradas duran hasta ocho horas y requieren la misma `SESSION_SECRET` privada entre instancias de un mismo entorno. Cambiar esa clave invalida todas las sesiones de ese entorno. Cerrar sesión elimina la cookie de ese navegador; invalidar globalmente una cookie copiada previamente requiere un mecanismo de revocación del backend o un almacén compartido. Render mantiene la autoridad sobre el estado de las cuentas y los permisos vigentes.

Documentación oficial consultada:

- https://vercel.com/docs/frameworks/full-stack/nextjs
- https://vercel.com/docs/environment-variables

- https://render.com/docs/deploy-nextjs-app
- https://render.com/docs/blueprint-spec
- https://render.com/docs/node-version
- https://render.com/docs/web-services#port-binding
