/**
 * Operaciones de la API de Render que el panel puede pedir y el permiso que exige cada una.
 * Las rutas son relativas a /api/ y ":id" representa un número. Fuente: BajoCero_API_Server.http.
 * `null` = solo necesita una sesión del personal (la API filtra el resultado según los permisos).
 */
type Operacion = readonly [metodo: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", ruta: string, permiso: string | readonly string[] | null];

const operaciones: readonly Operacion[] = [
  ["GET", "auth/contexto", null],
  ["GET", "panel", "panel.leer"],
  ["GET", "busqueda", null],

  // Equipo
  ["GET", "roles", "roles.leer"], ["GET", "roles/:id", "roles.leer"], ["GET", "permisos", "roles.leer"],
  ["POST", "roles", "roles.crear"], ["PUT", "roles/:id", "roles.actualizar"], ["PUT", "roles/:id/permisos", "roles.actualizar"],
  ["GET", "empleados", "empleados.leer"], ["GET", "empleados/:id", "empleados.leer"], ["GET", "empleados/:id/roles", "empleados.leer"],
  ["POST", "empleados", "empleados.crear"],
  ["POST", "empleados/:id/desactivar", "empleados.desactivar"], ["POST", "empleados/:id/reactivar", "empleados.desactivar"],
  ["POST", "empleados/:id/roles", "roles.asignar"], ["PUT", "empleados/:id/roles/:id", "roles.asignar"],

  // Clientes y crédito
  ["GET", "clientes", "clientes.leer"], ["GET", "clientes/:id", "clientes.leer"], ["GET", "clientes/:id/direcciones", "clientes.leer"],
  ["POST", "clientes", "clientes.crear"], ["PUT", "clientes/:id", "clientes.actualizar"],
  ["POST", "clientes/:id/direcciones", "clientes.actualizar"], ["PUT", "clientes/:id/direcciones/:id", "clientes.actualizar"], ["DELETE", "clientes/:id/direcciones/:id", "clientes.actualizar"],
  ["GET", "clientes/:id/historial", "clientes.historial.leer"], ["GET", "clientes/:id/historial/compras", "clientes.historial.leer"],
  ["GET", "clientes/:id/historial/pedidos", "clientes.historial.leer"],
  ["GET", "clientes/:id/credito", "credito.leer"], ["GET", "clientes/:id/saldos", "credito.leer"], ["PUT", "clientes/:id/credito", "credito.actualizar"],

  // Compras, insumos y almacenes
  ["GET", "proveedores", "proveedores.leer"], ["GET", "proveedores/:id", "proveedores.leer"],
  ["POST", "proveedores", "proveedores.crear"], ["PUT", "proveedores/:id", "proveedores.actualizar"],
  ["GET", "almacenes", "almacenes.leer"], ["GET", "almacenes/:id", "almacenes.leer"],
  ["POST", "almacenes", "almacenes.crear"], ["PUT", "almacenes/:id", "almacenes.actualizar"],
  ["GET", "insumos", "insumos.leer"], ["GET", "insumos/:id", "insumos.leer"],
  ["POST", "insumos", "insumos.crear"], ["PUT", "insumos/:id", "insumos.actualizar"],
  ["GET", "compras", "compras.leer"], ["GET", "compras/:id", "compras.leer"], ["GET", "compras/:id/recepciones", "compras.leer"],
  ["POST", "compras", "compras.crear"], ["POST", "compras/:id/recepciones", "compras.recibir"], ["POST", "compras/:id/cancelar", "compras.crear"],

  // Catálogo
  ["GET", "productos", "productos.leer"], ["GET", "productos/categorias", "productos.leer"], ["GET", "productos/:id", "productos.leer"],
  ["POST", "productos", "productos.crear"], ["PUT", "productos/:id", "productos.actualizar"],
  ["GET", "productos/:id/formatos", "formatos.leer"], ["POST", "productos/:id/formatos", "formatos.crear"],
  ["PUT", "productos/:id/formatos/:id", "formatos.actualizar"],

  // Producción
  ["GET", "productos/:id/receta", "produccion.leer"], ["PUT", "productos/:id/receta", "produccion.crear"],
  ["GET", "produccion/requerimientos", "produccion.leer"], ["GET", "produccion/ordenes", "produccion.leer"],
  ["GET", "produccion/ordenes/:id", "produccion.leer"], ["POST", "produccion/ordenes", "produccion.crear"],
  ["POST", "produccion/ordenes/:id/iniciar", "produccion.ejecutar"], ["POST", "produccion/ordenes/:id/consumos", "produccion.ejecutar"],
  ["POST", "produccion/ordenes/:id/resultados", "produccion.ejecutar"], ["POST", "produccion/ordenes/:id/cancelar", "produccion.ejecutar"],

  // Inventario y alertas
  ["GET", "inventario/existencias", "inventario.leer"], ["GET", "inventario/lotes", "inventario.leer"],
  ["GET", "inventario/movimientos", "inventario.leer"], ["GET", "inventario/seleccion-lotes", "inventario.leer"],
  ["POST", "inventario/ajustes/insumo", "inventario.ajustar"], ["POST", "inventario/ajustes/producto", "inventario.ajustar"],
  ["POST", "inventario/lotes/:id/excluir", "inventario.ajustar"], ["POST", "inventario/conversiones", "inventario.convertir"], ["POST", "inventario/traslados", "inventario.ajustar"],
  ["GET", "alertas", "alertas.leer"], ["POST", "alertas/generar", "alertas.atender"], ["POST", "alertas/:id/atender", "alertas.atender"],

  // Ventas y pagos
  ["GET", "ventas", "ventas.leer"], ["GET", "ventas/:id", "ventas.leer"], ["GET", "ventas/:id/comprobante", "ventas.leer"],
  ["POST", "ventas", "ventas.crear"], ["POST", "ventas/:id/confirmar", "ventas.confirmar"], ["POST", "ventas/:id/cancelar", "ventas.confirmar"],
  ["GET", "ventas/:id/pagos", "pagos.leer"], ["POST", "ventas/:id/pagos", "pagos.crear"],
  ["POST", "ventas/:id/pagos/:id/comprobante", "pagos.crear"], ["POST", "ventas/:id/pagos/:id/revision", "pagos.revisar"],
  ["GET", "ventas/:id/promociones", "promociones.leer"],

  // Préstamos de envases
  ["GET", "activos/tipos", "activos.leer"], ["POST", "activos/tipos", "activos.reponer"], ["PUT", "activos/tipos/:id", "activos.reponer"],
  ["GET", "activos/prestamos", "activos.leer"], ["GET", "activos/prestamos/:id", "activos.leer"],
  ["GET", "activos/prestamos/:id/devoluciones", "activos.leer"], ["POST", "activos/prestamos", "activos.prestar"],
  ["POST", "activos/prestamos/:id/devoluciones", "activos.devolver"], ["POST", "activos/prestamos/:id/reposiciones", "activos.reponer"],
  ["GET", "activos/cargos", "activos.leer"], ["POST", "activos/cargos/:id/pagos", "activos.reponer"],

  // Promociones
  ["GET", "promociones", "promociones.leer"], ["GET", "promociones/:id", "promociones.leer"], ["GET", "promociones/aplicables", "promociones.leer"],
  ["POST", "promociones", "promociones.crear"], ["PUT", "promociones/:id", "promociones.actualizar"],

  // Pedidos y reembolsos
  ["GET", "pedidos", ["pedidos.gestionar", "ventas.leer"]], ["GET", "pedidos/:id", ["ventas.leer", "pedidos.gestionar"]], ["GET", "pedidos/:id/seguimiento", ["ventas.leer", "pedidos.gestionar"]],
  ["GET", "pedidos/:id/seguimiento/stream", ["logistica.leer", "ventas.leer"]],
  ["POST", "pedidos/:id/confirmar", "pedidos.gestionar"],
  ["POST", "pedidos/:id/estado", "pedidos.gestionar"], ["POST", "pedidos/:id/retiro", "pedidos.gestionar"],
  ["POST", "pedidos/:id/cancelar", "pedidos.gestionar"], ["POST", "pedidos/:id/reasignar-lotes", "pedidos.gestionar"],
  ["GET", "reembolsos", "reportes.leer"], ["POST", "reembolsos", "pedidos.gestionar"], ["POST", "reembolsos/:id/revision", "pedidos.gestionar"],

  // Logística y reparto
  ["GET", "logistica/zonas", "logistica.leer"], ["GET", "logistica/tarifas", "logistica.leer"],
  ["GET", "logistica/vehiculos", "logistica.leer"], ["GET", "logistica/repartidores", "logistica.leer"],
  ["GET", "logistica/asignaciones", "logistica.leer"], ["GET", "logistica/recorridos", "logistica.leer"],
  ["GET", "logistica/recorridos/stream", "logistica.leer"], ["GET", "logistica/recorridos/:id", "logistica.leer"],
  ["POST", "logistica/zonas", "logistica.gestionar"], ["PUT", "logistica/zonas/:id", "logistica.gestionar"],
  ["POST", "logistica/tarifas", "logistica.gestionar"], ["PUT", "logistica/tarifas/:id", "logistica.gestionar"],
  ["POST", "logistica/vehiculos", "logistica.gestionar"], ["PUT", "logistica/vehiculos/:id", "logistica.gestionar"],
  ["POST", "logistica/repartidores", "logistica.gestionar"], ["PUT", "logistica/repartidores/:id", "logistica.gestionar"],
  ["POST", "logistica/asignaciones", "logistica.gestionar"], ["POST", "logistica/asignaciones/:id/cerrar", "logistica.gestionar"],
  ["POST", "logistica/recorridos", ["reparto.ejecutar", "logistica.gestionar"]], ["POST", "logistica/recorridos/:id/pedidos", ["reparto.ejecutar", "logistica.gestionar"]],
  ["POST", "logistica/recorridos/:id/carga", ["reparto.ejecutar", "logistica.gestionar"]], ["POST", "logistica/recorridos/:id/cierre", ["reparto.ejecutar", "logistica.gestionar"]],
  ["POST", "logistica/recorridos/:id/cancelar", ["reparto.ejecutar", "logistica.gestionar"]],
  ["GET", "reparto/entregas/mias", "reparto.ejecutar"], ["POST", "reparto/entregas/:id/estado", "reparto.ejecutar"],
  ["POST", "reparto/entregas/:id/confirmar", "reparto.ejecutar"], ["POST", "reparto/entregas/:id/fallida", "reparto.ejecutar"],
  ["POST", "reparto/entregas/:id/resolver", ["reparto.ejecutar", "logistica.gestionar"]],
  ["POST", "reparto/recorridos/:id/ubicacion", "reparto.ejecutar"],

  // Notificaciones, reportes y auditoría
  ["GET", "notificaciones", "notificaciones.gestionar"], ["POST", "notificaciones/:id/reintentar", "notificaciones.gestionar"],
  ["POST", "notificaciones/comprobantes/:id/reintentar", "notificaciones.gestionar"],
  ...["ventas", "produccion", "inventario", "reparto", "cobranza", "activos", "promociones", "vencimientos", "movimientos",
    "compras", "mas-vendidos", "cancelaciones"].flatMap(r => [["GET", `reportes/${r}`, "reportes.leer"], ["GET", `reportes/${r}/exportar`, "reportes.leer"]] as Operacion[]),
  ["GET", "auditoria", "auditoria.leer"], ["GET", "auditoria/entidades", "auditoria.leer"],
];

const patrones = operaciones.map(([metodo, ruta, permiso]) =>
  ({ metodo, permiso, patron: new RegExp(`^${ruta.replaceAll(":id", "\\d+")}$`) }));

/** Devuelve el permiso (o lista de permisos alternativos) que exige la operación, `null` si basta la sesión, o `undefined` si no está permitida. */
export function permisoDe(metodo: string, ruta: string): string | readonly string[] | null | undefined {
  const op = patrones.find(p => p.metodo === metodo && p.patron.test(ruta));
  return op ? op.permiso : undefined;
}
