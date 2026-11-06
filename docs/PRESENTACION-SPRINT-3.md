# Presentación Bajo Cero — Sprint 3

Fecha de revisión: 6 de noviembre de 2026. Alcance según capturas de Jira y reparto confirmado: PB-37, PB-38 y PB-40. Integración con PB-39, PB-41 y PB-43 de la compañera. Este documento no declara terminados los 96 requisitos del sistema ni cambia el tablero de Jira.

## Abrir el proyecto

Para trabajar: ejecutar `D:\bajocero\INICIAR_BAJO_CERO.cmd` y abrir http://localhost:3000. Mantener la ventana abierta.

Para presentar con la compilación de producción: ejecutar `D:\bajocero\PRESENTAR_BAJO_CERO.cmd`. Comprueba el proyecto, compila y sirve en http://localhost:3001. Si aparece un error, la ventana se queda abierta para leerlo. Evitar otro servidor en ese mismo puerto.

No se necesita pgAdmin ni acceso directo a PostgreSQL para estas tareas de frontend. La URL de Render está en `.env.local`; no subir este archivo al repositorio. No hay contraseñas de administrador incluidas.

## Evidencia por ticket

| Ticket | Implementación | Cómo mostrarlo | Verificación pendiente |
| --- | --- | --- | --- |
| PB-37 | Landing y catálogo públicos, login existente, protección de checkout, carrito persistente, regreso al inicio y accesos de cliente | `/`, `/catalogo`, agregar al carrito, Continuar sin sesión, login cliente, portada, Mis datos/Historial | Repetir con la cuenta real de cliente del equipo; no se registraron cuentas remotas durante esta revisión |
| PB-38 | Directorio con búsqueda, estado, paginación y filtro de rol sobre la página; detalle de cuenta; desactivar/reactivar con confirmación; alta enlazada al formulario de PB-41 | `/panel?vista=empleados`; seleccionar cuenta de prueba distinta de la propia; cambiar estado; ver vigencias | Probar con administrador autorizado y empleado de prueba en Render |
| PB-40 | Listar, crear y editar rol; descripción/estado; permisos por módulo y búsqueda; confirmación al reducir acceso; administrador protegido | `/panel?vista=roles`; crear supervisor; asignar permisos; editar; guardar | Guardar y releer con administrador en Render para confirmar aceptación del contrato |
| PB-39 — integración | Menú y acciones según permisos; consulta del contexto vigente al abrir panel y antes de las operaciones del proxy | Demostración Administrador/Gerente/Vendedor; panel real con una cuenta de cada rol | Verificar cuentas reales de cada rol; el backend debe rechazar también operaciones no autorizadas |
| PB-41 — integración | Formulario existente integrado al panel; roles desde API; POST empleados; validación local y errores de campos del servidor | Registrar empleado desde Empleados; comprobar rol seleccionado y mensajes | Alta remota autorizada y posterior login con ese empleado |
| PB-43 — compañera | Autorregistro particular/empresa y login cliente conservados | `/registro`, alternar tipo; `/login` | La compañera informó una prueba real exitosa; no se repitió creando datos durante esta revisión |

## Ensayar sin modificar Render

Abrir http://localhost:3000/panel/demo (o el mismo camino en el puerto 3001). Está rotulado **Demostración local / datos ficticios**. El adaptador solo modifica sessionStorage de esa pestaña. El panel real nunca utiliza este adaptador.

1. Administrador: entrar en Empleados, buscar por CI o usuario, ver una cuenta, desactivarla con motivo y reactivarla. La propia cuenta de ejemplo no puede desactivarse desde su fila.
2. Ver la cuenta reactivada: las vigencias cerradas siguen cerradas. Asignar un rol activo si corresponde y consultar el historial.
3. Registrar un empleado ficticio con un usuario nuevo y un rol. Volver al directorio y buscarlo. La contraseña no se conserva en los datos de demostración.
4. Roles y permisos: crear `supervisor`, escribir una descripción y seleccionar permisos. Editar ese rol y quitar un permiso: aparece la confirmación antes de guardar. Reabrirlo para comprobar el cambio.
5. Cambiar al perfil Gerente: dispone del catálogo de prueba y de consulta de empleados. No tiene alta ni acciones para cambiar estado o roles.
6. Cambiar a Vendedor: dispone de Clientes e Historial. Abrir por URL una vista no autorizada muestra el estado sin acceso.
7. Alternar modo claro/oscuro. En pantalla pequeña la navegación se convierte en una fila desplazable y las tablas conservan desplazamiento horizontal.

Los perfiles de prueba son un selector de demostración. No representan la autorización del servidor ni sustituyen el login real. Cambiar la configuración de un rol de prueba permite ensayar PB-40; los tres perfiles del selector se mantienen fijos para repetir la exposición. El catálogo de prueba conserva el comportamiento de la compañera: los cambios de productos se pierden al recargar.

## Guion breve

“La tienda puede visitarse sin iniciar sesión. Para continuar con un pedido se exige una cuenta cliente y se conserva el carrito. Al entrar aparecen los accesos a su cuenta e historiales. El personal usa un acceso distinto: su menú depende de los permisos de la API. En mi parte implementé la landing, la administración de cuentas de empleados y la configuración de roles y permisos. El formulario de alta y el menú se integran con las tareas de mi compañera.”

## Pruebas y límites

- `npm.cmd run test:sprints`: 31 comprobaciones con respuestas controladas: sesión cifrada HttpOnly, lectura entre instancias, alteración/rechazo/vencimiento de cookies, clave privada obligatoria, cierre de sesión, separación cliente/personal, origen externo, rutas limitadas, permisos revocados, identidad del actor, parámetros de paginación, errores de validación, contrato de permisos, registro sin confirmación, lecturas paralelas autorizadas, caché aislada e invalidación y operaciones de demostración.
- `npm.cmd run lint`: control de TypeScript/React y estilo estático.
- `npm.cmd run build`: compilación de producción.
- Las rutas públicas y la demostración se comprueban por HTTP; las rutas privadas rechazan consultas sin sesión. Render respondió a salud y confirmó que tiene administrador configurado.
- La compilación de producción quedó iniciada en el puerto 3001. Se verificaron 7 rutas públicas/de demostración (200), 4 rutas privadas con redirección al login (307), 3 endpoints de personal sin sesión (401) y una consulta de sesión anónima vacía. Estos controles no sustituyen el recorrido visual o las operaciones autenticadas.
- **Pendiente para dar por comprobada la integración real:** usar una cuenta administradora válida. No se dispone de su sesión ni se han creado empleados o modificado roles reales en Render.
- La herramienta de revisión visual del navegador no pudo acceder con seguridad a la pestaña. No hay validación visual automática ni medición de FPS; el diseño adaptable está implementado en CSS y debe recorrerse en el navegador antes de exponer.
- Las sesiones duran hasta ocho horas y se conservan en una cookie cifrada. Configurar la misma `SESSION_SECRET` privada en las funciones del entorno de Vercel permite leerlas entre instancias y después de reiniciar. Rotar la clave invalida las sesiones. Cerrar sesión elimina la cookie de ese navegador; revocar globalmente cookies previamente copiadas requiere soporte del backend o un almacén compartido.
- La API de referencia autentica las operaciones con `X-Empleado-Id` / `X-Cliente-Id`, sin token entregado por login. Este frontend conserva ese contrato; endurecer la autenticación del servicio corresponde al equipo backend.
- El catálogo público usa el PDF oficial, no stock en tiempo real. Pedidos nuevos, pagos, inventario, producción, reparto, reportes y métricas comerciales no están incluidos en estos tres tickets. Checkout no inventa pedidos ni cobros.
- El estado de los tickets en Jira no fue modificado. El cierre debe apoyarse en los criterios y las pruebas anteriores.

## Archivos principales

- PB-37: `src/app/page.tsx`, `src/app/tienda/`, `src/app/checkout/page.tsx`, `src/app/compras/page.tsx`, `src/app/cuenta/page.tsx`.
- PB-38: `src/app/panel/cuentas-empleados.tsx`, `src/app/panel/alta-empleado.tsx`.
- PB-40: `src/app/panel/roles-permisos.tsx`.
- Panel y diseño: `src/app/panel/page.tsx`, `centro.module.css`, `dialogo.tsx`.
- Acceso al backend: `src/app/api/personal/[...ruta]/route.ts`, `src/lib/sesion.ts`, `src/lib/personal.ts`.
- Demostración aislada: `src/app/panel/demo/vista-demo.tsx`, `simulacion.ts`.
- Verificación reproducible: `scripts/verificar-sprints.cjs`.
