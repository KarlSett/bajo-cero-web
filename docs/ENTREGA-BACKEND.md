# Entrega del frontend para backend

El frontend está listo para probarse con datos ficticios. Este documento resume qué hace y qué necesita de la API.

## Qué es real y qué es demostración

| Rutas | Datos |
|---|---|
| `/login`, `/registro`, `/cuenta`, `/compras`, `/pedidos`, `/panel` | Usan la API de Render |
| `/`, `/catalogo`, `/carrito` | Catálogo oficial. En modo demostración muestran stock y promociones ficticios |
| `/checkout` | Muestra la selección. **No crea pedidos reales** |
| `/demo` y `/panel/demo` | Demostración completa en `localStorage`. No llaman a Render |

La demostración no es segura ni sirve para producción: cualquiera puede cambiar los datos de su navegador, y no se
comparten entre computadoras. Sus mapas cargan imágenes de OpenStreetMap, que recibe la zona consultada y la IP. Antes
de publicar, hay que elegir un proveedor de mapas adecuado y revisar sus condiciones de uso.

## Dónde está cada cosa

- `src/negocio/tipos.ts`: datos que usan las pantallas.
- `src/negocio/comercial.ts` e `inventario.ts`: precios, promociones, pagos, crédito, reservas y lotes.
- `src/negocio/acciones/`: operaciones con su permiso y sus validaciones.
- `src/negocio/motor.ts`: revisa el permiso, trabaja sobre una copia y registra la auditoría.
- `src/negocio/almacen.ts`: guarda la demostración en el navegador.
- `src/app/panel/gestion/contexto.tsx`: entrega los datos y las acciones a las pantallas.
- `scripts/verificar-negocio.cjs`: pruebas de las reglas. Sirven como ejemplos para el backend.

## Cómo conectarlo

1. Implementar las operaciones en la API. Las que modifican varias tablas necesitan una transacción.
2. Cambiar `ejecutarAccion` para llamar a la API y mostrar sus errores.
3. Reemplazar `useEstadoDemo` por consultas por módulo, con filtros y páginas en el servidor. **Las pantallas hoy
   leen todos los datos juntos, así que este paso sí requiere adaptar las lecturas.**
4. Agregar cada ruta permitida al proxy (`src/app/api/personal/[...ruta]/route.ts`). Las acciones del cliente
   necesitan su propio proxy con sesión.
5. Agregar los módulos conectados a `src/app/panel/panel-cliente.tsx` y pasar el pedido a `/checkout` y `/pedidos`.
6. Guardar las imágenes en un almacenamiento de archivos, no como texto en la base.

El backend siempre debe validar la identidad, los permisos, los precios, el stock, los saldos y los estados. Nunca
debe confiar en los totales del navegador: `totalVisto` solo sirve para avisar que el precio cambió.

## Operaciones

Los nombres y permisos son una propuesta para acordar. Los datos de cada acción están tipados en `acciones/`.
Empleados y roles ya usan el contrato actual de Render.

| Operación | Qué hace | Permiso |
|---|---|---|
| `clientes.guardar` | Guardar cliente | `clientes.gestionar` |
| `clientes.actualizarPropio` | Actualizar mis datos | Cliente dueño de la cuenta |
| `direcciones.guardar` | Guardar dirección | `clientes.gestionar` |
| `direcciones.guardarPropia` | Guardar mi dirección | Cliente dueño de la cuenta |
| `creditos.autorizar` | Actualizar crédito | `creditos.autorizar` |
| `promociones.guardar` | Guardar promoción | `promociones.gestionar` |
| `pedidos.crear` | Confirmar pedido | Cliente dueño de la cuenta |
| `pedidos.cancelarPropio` | Cancelar mi pedido | Cliente dueño de la cuenta |
| `pedidos.cancelar` | Cancelar pedido | `pedidos.gestionar` |
| `pedidos.avanzar` | Avanzar pedido | `pedidos.gestionar` |
| `pedidos.retirar` | Entregar pedido en el local | `pedidos.gestionar` |
| `pedidos.reasignarLotes` | Reasignar lotes vencidos | `pedidos.gestionar` |
| `ventas.registrarLocal` | Registrar venta en el local | `ventas.gestionar` |
| `ventas.confirmar` | Confirmar venta | `ventas.gestionar` |
| `ventas.cancelar` | Cancelar venta | `ventas.gestionar` |
| `pagos.registrar` | Registrar pago | `pagos.registrar` |
| `pagos.registrarPropio` | Enviar comprobante QR | Cliente dueño de la cuenta |
| `pagos.revisar` | Revisar pago QR | `pagos.revisar` |
| `reembolsos.completar` | Registrar reembolso | `reembolsos.gestionar` |
| `comprobantes.enviar` | Enviar comprobante | `comprobantes.enviar` |
| `prestamos.crear` | Registrar préstamo | `prestamos.gestionar` |
| `prestamos.devolver` | Registrar devolución | `prestamos.gestionar` |
| `prestamos.cargar` | Registrar cargo de reposición | `prestamos.gestionar` |
| `prestamos.cobrarCargo` | Cobrar cargo de reposición | `pagos.registrar` |
| `tiposActivo.guardar` | Guardar tipo de envase o equipo | `prestamos.gestionar` |
| `familias.guardar` | Guardar familia | `productos.gestionar` |
| `productos.guardar` | Guardar producto | `productos.gestionar` |
| `productos.receta` | Guardar receta | `produccion.gestionar` |
| `depositos.guardar` | Guardar depósito | `depositos.gestionar` |
| `inventario.ingresar` | Registrar ingreso de producto | `inventario.ajustar` |
| `inventario.ajustar` | Ajustar existencias | `inventario.ajustar` |
| `inventario.trasladar` | Trasladar existencias | `inventario.ajustar` |
| `insumos.guardar` | Guardar insumo | `insumos.gestionar` |
| `insumos.ajustar` | Ajustar insumo | `inventario.ajustar` |
| `proveedores.guardar` | Guardar proveedor | `proveedores.gestionar` |
| `compras.guardar` | Guardar orden de compra | `compras.gestionar` |
| `compras.recibir` | Recibir compra | `compras.recibir` |
| `compras.cancelar` | Cancelar compra | `compras.gestionar` |
| `produccion.crear` | Crear orden de producción | `produccion.gestionar` |
| `produccion.iniciar` | Iniciar producción | `produccion.gestionar` |
| `produccion.consumir` | Registrar consumo adicional | `produccion.gestionar` |
| `produccion.completar` | Completar producción | `produccion.gestionar` |
| `produccion.cancelar` | Cancelar producción | `produccion.gestionar` |
| `zonas.guardar` | Guardar zona y tarifa | `zonas.gestionar` |
| `vehiculos.guardar` | Guardar vehículo | `vehiculos.gestionar` |
| `repartidores.guardar` | Guardar repartidor | `vehiculos.gestionar` |
| `vehiculos.asignar` | Asignar vehículo | `vehiculos.gestionar` |
| `vehiculos.liberar` | Finalizar asignación | `vehiculos.gestionar` |
| `recorridos.crear` | Planificar recorrido | `reparto.planificar` |
| `recorridos.ordenar` | Cambiar orden del recorrido | `reparto.planificar` |
| `recorridos.cancelar` | Cancelar recorrido | `reparto.planificar` |
| `recorridos.despachar` | Confirmar carga y salida | `reparto.planificar` |
| `entregas.avanzar` | Actualizar entrega | `reparto.entregar` |
| `entregas.confirmar` | Confirmar entrega | `reparto.entregar` |
| `entregas.fallar` | Registrar entrega fallida | `reparto.entregar` |
| `recorridos.cerrar` | Cerrar recorrido | `reparto.planificar` |
| `entregas.resolver` | Resolver entrega fallida | `reparto.planificar` |
| `alertas.atender` | Atender alerta | `alertas.atender` |

`clave` evita repetir pedidos, ventas locales y recepciones. Los pagos, las devoluciones de dinero y los cambios de
stock también deben protegerse contra solicitudes repetidas y cambios simultáneos.

## Estados

- **Pedido a domicilio:** confirmado → en preparación → listo → despachado → entregado.
- **Pedido para retirar:** confirmado → en preparación → listo para retirar → retirado.
- **Entrega:** asignada → en camino → en atención → entregada o fallida. También puede fallar cuando está en camino.
- **Después de una entrega fallida:** se cierra el recorrido y se reprograma, vuelve a pendientes o se cancela.
- **Cancelación:** antes de despachar o retirar, o al resolver una entrega fallida.
- **Venta:** pendiente → confirmada o cancelada. El pago se calcula aparte: pendiente, parcial o pagado.
- **Pago QR:** pendiente → confirmado o rechazado. Solo el confirmado reduce el saldo.
- **Compra:** pedida → parcial → recibida. También puede pasar directo a recibida, o cancelarse antes de recibir algo.
- **Producción:** planificada → en proceso → completada. Se puede cancelar antes de completarla.
- **Recorrido:** planificado → en ruta → cerrado. Se puede cancelar antes de salir.

La app móvil debe usar los mismos estados de entrega.

## Decisiones pendientes sobre la base

Según el DBML recibido; no se comparó con la base actual de AWS.

1. `venta.cliente_id` es obligatorio, pero se puede vender en el local sin identificar al cliente (RF31, RF92).
2. `pago.empleado_id` es obligatorio, pero el cliente puede enviar un QR (RF34). Además, un QR no debe crearse con el
   estado `confirmado`, que es el valor por defecto.
3. `rol_permiso` no guarda fechas ni historial (RF02).
4. `lote.orden_id` impide tener lotes de productos comprados para revender.
5. `lote.fecha_elaboracion` es obligatoria, pero el lote se asocia a la orden antes de producir (RF13, RF17).
6. `pedido_cliente` no copia las referencias, el contacto ni el teléfono usados en la entrega (RF29, RF48).
7. `notificacion_cliente` no guarda el canal (RF76).
8. Falta decidir dónde guardar las familias múltiples, las cuotas, la fecha de entrega prevista, el tipo y
   kilometraje del vehículo, la descripción del proveedor, el nombre y NIT del comprobante, y el área, turno y
   dirección del empleado. Las pantallas de empleados no incluyen estos tres últimos porque la API actual no los usa.

## Datos que debe confirmar la empresa

- Ubicación de la planta, zonas, tarifas y proveedor de mapas.
- Pesos, mínimos, vencimientos, recetas, costos y promociones. Los actuales son ejemplos.
- Precios del catálogo, condiciones de crédito, cuenta QR y valor de los envases prestados.
- Si la cancelación de una producción en proceso siempre devuelve todos los insumos.
- Correo, WhatsApp y requisitos fiscales. El comprobante de la demostración **no tiene validez fiscal**.

## Qué falta para cumplir los requisitos en producción

- La demostración simula los procesos del panel y del cliente. **Los RF que dependen del servidor se cumplen solo
  después de conectarlos y probarlos con la API.**
- RF03 y RF05: cierre de sesiones y permisos reales en el servidor.
- RF28 en la demostración: no crea contraseñas. El registro real sí está conectado a Render.
- RF65: propone la parada más cercana según la distancia en línea recta, sin calles ni tráfico.
- RF66-RF69: deben conectarse con la app móvil. El panel permite probar el proceso.
- RF75 y RF76: los envíos son simulados.
- RF96: la protección real contra cambios y borrados corresponde al backend y la base.
- RNF01: falta comprobar cómo se guardan las contraseñas en el backend.
- RNF02-RNF04: falta medir el rendimiento y la disponibilidad con la API desplegada.
