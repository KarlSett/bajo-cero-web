import type { Grupo } from "./marco-panel";

/** Menú de la demostración. Cada sección aparece solo si el rol tiene su permiso de lectura. */
export const gruposDemo: Grupo[] = [
  { nombre: "Ventas", modulos: [
    { id: "venta-local", titulo: "Nueva venta", permiso: "ventas.gestionar", detalle: "Elige los productos, revisa el total y cobra." },
    { id: "pedidos", titulo: "Pedidos", permiso: "pedidos.leer", detalle: "Prepara, entrega en el local o cancela los pedidos web." },
    { id: "ventas", titulo: "Ventas y pagos", permiso: "ventas.leer", detalle: "Revisa ventas, pagos QR, reembolsos y comprobantes." },
    { id: "clientes", titulo: "Clientes", permiso: "clientes.leer", detalle: "Consulta datos, direcciones, historial y crédito." },
    { id: "promociones", titulo: "Promociones", permiso: "promociones.leer", detalle: "Crea descuentos con fechas y condiciones claras." },
    { id: "prestamos", titulo: "Préstamos", permiso: "prestamos.leer", detalle: "Controla los botellones y dispensers prestados." },
  ] },
  { nombre: "Catálogo y stock", modulos: [
    { id: "productos", titulo: "Catálogo", permiso: "productos.leer", detalle: "Administra productos, fotos, precios y familias." },
    { id: "inventario", titulo: "Inventario", permiso: "inventario.leer", detalle: "Consulta lotes, movimientos, ajustes y depósitos." },
    { id: "produccion", titulo: "Producción", permiso: "produccion.leer", detalle: "Sigue cada orden desde los insumos hasta su lote." },
  ] },
  { nombre: "Compras", modulos: [
    { id: "compras", titulo: "Órdenes de compra", permiso: "compras.leer", detalle: "Pide insumos y registra lo que llega." },
    { id: "insumos", titulo: "Insumos", permiso: "insumos.leer", detalle: "Revisa existencias, mínimos y costos." },
    { id: "proveedores", titulo: "Proveedores", permiso: "proveedores.leer", detalle: "Guarda los datos y contactos de tus proveedores." },
  ] },
  { nombre: "Reparto", modulos: [
    { id: "reparto", titulo: "Recorridos y entregas", permiso: "reparto.leer", detalle: "Planifica, despacha, entrega y cierra los recorridos." },
    { id: "vehiculos", titulo: "Vehículos y repartidores", permiso: "vehiculos.leer", detalle: "Controla la flota, el SOAT y las asignaciones." },
    { id: "zonas", titulo: "Zonas y tarifas", permiso: "zonas.leer", detalle: "Dibuja las zonas de entrega y define su costo." },
  ] },
  { nombre: "Control", modulos: [
    { id: "alertas", titulo: "Alertas", permiso: "alertas.leer", detalle: "Revisa lo que necesita atención." },
    { id: "reportes", titulo: "Reportes", permiso: "reportes.leer", detalle: "Consulta y descarga la información del negocio." },
    { id: "auditoria", titulo: "Auditoría", permiso: "auditoria.leer", detalle: "Mira quién hizo cada cambio y qué cambió." },
  ] },
  { nombre: "Equipo", modulos: [
    { id: "empleados", titulo: "Empleados", permiso: "empleados.leer", detalle: "Administra las cuentas y los roles del equipo." },
    { id: "roles", titulo: "Roles y permisos", permiso: "roles.leer", detalle: "Elige qué puede hacer cada rol." },
  ] },
];
