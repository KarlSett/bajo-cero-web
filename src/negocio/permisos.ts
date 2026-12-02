import type { Permiso } from "@/lib/personal";

const lista: [codigo: string, descripcion: string][] = [
  ["empleados.leer", "Consultar cuentas de empleados"],
  ["empleados.crear", "Registrar empleados"],
  ["empleados.desactivar", "Desactivar y reactivar cuentas"],
  ["roles.leer", "Consultar roles y permisos"],
  ["roles.crear", "Crear roles"],
  ["roles.actualizar", "Modificar roles y sus permisos"],
  ["roles.asignar", "Asignar roles y finalizar vigencias"],
  ["clientes.leer", "Consultar clientes"],
  ["clientes.historial.leer", "Consultar compras y pedidos"],
  ["clientes.gestionar", "Registrar y actualizar clientes"],
  ["creditos.autorizar", "Habilitar o suspender créditos"],
  ["productos.leer", "Consultar productos y familias"],
  ["productos.gestionar", "Registrar y actualizar productos y familias"],
  ["inventario.leer", "Consultar existencias y movimientos"],
  ["inventario.ajustar", "Registrar ingresos, ajustes y traslados"],
  ["depositos.gestionar", "Registrar y actualizar depósitos"],
  ["insumos.leer", "Consultar insumos"],
  ["insumos.gestionar", "Registrar y actualizar insumos"],
  ["proveedores.leer", "Consultar proveedores"],
  ["proveedores.gestionar", "Registrar y actualizar proveedores"],
  ["compras.leer", "Consultar órdenes de compra"],
  ["compras.gestionar", "Registrar y cancelar órdenes de compra"],
  ["compras.recibir", "Registrar recepciones de compras"],
  ["produccion.leer", "Consultar producción y recetas"],
  ["produccion.gestionar", "Gestionar recetas y órdenes de producción"],
  ["ventas.leer", "Consultar ventas, pagos y comprobantes"],
  ["ventas.gestionar", "Registrar, confirmar y cancelar ventas"],
  ["pagos.registrar", "Registrar pagos"],
  ["pagos.revisar", "Confirmar o rechazar pagos QR"],
  ["reembolsos.gestionar", "Registrar reembolsos"],
  ["comprobantes.enviar", "Enviar comprobantes"],
  ["prestamos.leer", "Consultar préstamos de envases y dispensers"],
  ["prestamos.gestionar", "Registrar préstamos, devoluciones y cargos"],
  ["promociones.leer", "Consultar promociones"],
  ["promociones.gestionar", "Registrar y actualizar promociones"],
  ["pedidos.leer", "Consultar pedidos"],
  ["pedidos.gestionar", "Preparar, entregar en el local y cancelar pedidos"],
  ["zonas.leer", "Consultar zonas y tarifas"],
  ["zonas.gestionar", "Registrar zonas y tarifas de envío"],
  ["vehiculos.leer", "Consultar vehículos y repartidores"],
  ["vehiculos.gestionar", "Gestionar vehículos, repartidores y asignaciones"],
  ["reparto.leer", "Consultar recorridos y entregas"],
  ["reparto.planificar", "Planificar, despachar y cerrar recorridos"],
  ["reparto.entregar", "Registrar el avance de las entregas"],
  ["alertas.leer", "Consultar alertas"],
  ["alertas.atender", "Registrar la atención de alertas"],
  ["reportes.leer", "Generar y exportar reportes"],
  ["auditoria.leer", "Consultar la auditoría"],
];

export const permisosDemo: Permiso[] = lista.map(([codigo, descripcion], i) => ({ permisoId: i + 1, codigo, descripcion }));
export const todosLosPermisos = permisosDemo.map(p => p.codigo);

const modulo = (...nombres: string[]) => todosLosPermisos.filter(codigo => nombres.includes(codigo.split(".")[0]));

/** Permisos iniciales de cada rol de la demostración. Se pueden cambiar en «Roles y permisos». */
export const permisosPorRol: Record<string, string[]> = {
  administrador: todosLosPermisos,
  gerente: [...todosLosPermisos.filter(codigo => codigo.endsWith(".leer") && !codigo.startsWith("roles")), "creditos.autorizar", "promociones.gestionar", "alertas.atender"],
  vendedor: [
    ...modulo("clientes", "ventas", "pedidos", "prestamos", "comprobantes"),
    "productos.leer", "promociones.leer", "pagos.registrar", "alertas.leer",
  ],
  almacenero: [
    ...modulo("inventario", "depositos", "insumos", "proveedores", "compras"),
    "productos.leer", "pedidos.leer", "pedidos.gestionar", "alertas.leer", "alertas.atender", "reportes.leer",
  ],
  produccion: [...modulo("produccion"), "productos.leer", "insumos.leer", "inventario.leer", "alertas.leer", "reportes.leer"],
  reparto: [...modulo("reparto", "vehiculos"), "zonas.leer", "pedidos.leer", "pagos.registrar", "alertas.leer", "alertas.atender", "reportes.leer"],
};
