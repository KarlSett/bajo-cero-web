import type { Empleado, Rol } from "@/lib/personal";

export type EstadoRegistro = "activo" | "inactivo";
export type Punto = { lat: number; lng: number };
export type Actor = { tipo: "empleado" | "cliente"; id: number; nombre: string; permisos: string[] };

export type Familia = { id: number; nombre: string; descripcion: string; estado: EstadoRegistro };
export type LineaReceta = { insumoId: number; cantidad: number };
export type Producto = {
  id: string;
  nombre: string;
  descripcion: string;
  categoria: string;
  presentacion: string;
  unidadVenta: string;
  pesoKg: number;
  precio: number;
  imagen: string;
  pagina: number;
  etiqueta?: string;
  minimo: number;
  vence: boolean;
  diasAlerta: number;
  retornable: boolean;
  familias: number[];
  receta: LineaReceta[];
  estado: EstadoRegistro;
};

export type Deposito = { id: number; nombre: string; direccion: string; tipo: string; capacidad: number; estado: EstadoRegistro };
export type Lote = {
  id: number;
  codigo: string;
  productoId: string;
  ordenId: number | null;
  elaboracion: string;
  vencimiento: string | null;
  ingreso: string;
  costoUnitario: number;
};
/** La ubicación es un depósito ("D1") o un vehículo ("V1"). */
export type Existencia = { loteId: number; ubicacion: string; fisica: number; reservada: number; noApta: number };
export type ReservaLote = { productoId: string; loteId: number; ubicacion: string; cantidad: number };
export type Movimiento = {
  id: number;
  fecha: string;
  tipo: string;
  articulo: "producto" | "insumo";
  articuloId: string;
  loteId: number | null;
  cantidad: number;
  origen: string;
  destino: string;
  motivo: string;
  responsable: string;
  operacion: string;
};
export type Ajuste = {
  id: number;
  fecha: string;
  articulo: string;
  ubicacion: string;
  anterior: number;
  resultante: number;
  motivo: string;
  responsable: string;
};

export type Insumo = {
  id: number;
  nombre: string;
  descripcion: string;
  unidad: string;
  minimo: number;
  costoPromedio: number;
  depositoId: number;
  estado: EstadoRegistro;
};
export type ExistenciaInsumo = { insumoId: number; depositoId: number; cantidad: number };
export type Proveedor = {
  id: number;
  razonSocial: string;
  nit: string;
  direccion: string;
  contacto: string;
  telefonos: string[];
  correo: string;
  descripcion: string;
  estado: EstadoRegistro;
};
export type LineaCompra = { insumoId: number; cantidad: number; costo: number; recibida: number };
export type Recepcion = {
  clave: string;
  fecha: string;
  depositoId: number;
  responsable: string;
  lineas: { insumoId: number; cantidad: number }[];
};
export type Compra = {
  id: number;
  proveedorId: number;
  fecha: string;
  llegada: string;
  estado: "pedida" | "parcial" | "recibida" | "cancelada";
  lineas: LineaCompra[];
  recepciones: Recepcion[];
  observaciones: string;
  responsable: string;
};

export type ConsumoInsumo = { insumoId: number; prevista: number; consumida: number; costo: number; depositos: { depositoId: number; cantidad: number; costo: number }[] };
export type OrdenProduccion = {
  id: number;
  codigoLote: string;
  productoId: string;
  cantidad: number;
  creada: string;
  planificada: string;
  inicio: string | null;
  fin: string | null;
  estado: "planificada" | "en_proceso" | "completada" | "cancelada";
  insumos: ConsumoInsumo[];
  aprobadas: number;
  rechazadas: number;
  motivoPerdida: string;
  costoTotal: number;
  costoUnitario: number | null;
  observaciones: string;
  responsable: string;
};

export type Direccion = Punto & {
  id: number;
  alias: string;
  direccion: string;
  referencias: string;
  contacto: string;
  telefono: string;
  estado: EstadoRegistro;
};
export type Credito = {
  estado: "habilitado" | "suspendido";
  limite: number;
  plazoDias: number;
  condiciones: string;
  responsable: string;
  fecha: string;
};
export type Cliente = {
  id: number;
  tipo: "particular" | "empresa";
  usuario: string;
  nombre: string;
  ci: string;
  nit: string;
  telefono: string;
  correo: string;
  canal: "correo" | "whatsapp";
  direcciones: Direccion[];
  creditos: Credito[];
  estado: EstadoRegistro;
};

export type Zona = { id: number; nombre: string; descripcion: string; limites: Punto[]; estado: EstadoRegistro };
export type Tarifa = { id: number; zonaId: number; costo: number; inicio: string; fin: string | null };
export type Promocion = {
  id: number;
  nombre: string;
  descripcion: string;
  tipo: "porcentaje" | "monto";
  valor: number;
  productos: string[];
  cantidadMinima: number;
  inicio: string;
  fin: string;
  combinable: boolean;
  estado: EstadoRegistro;
};
export type PromocionAplicada = { promocionId: number; nombre: string; condiciones: string; descuento: number };

export type LineaSolicitada = { productoId: string; cantidad: number };
export type LineaVenta = LineaSolicitada & {
  nombre: string;
  presentacion: string;
  precio: number;
  descuento: number;
  costo: number;
};
export type Cambio = { estado: string; fecha: string; responsable: string; nota: string };
export type EstadoPedido =
  | "confirmado" | "en_preparacion" | "listo" | "despachado" | "entregado"
  | "listo_retiro" | "retirado" | "entrega_fallida" | "cancelado";
export type Pedido = {
  id: number;
  clave: string;
  clienteId: number;
  ventaId: number;
  fecha: string;
  modalidad: "domicilio" | "retiro";
  fechaEntrega: string;
  destino: Direccion | null;
  zona: string;
  estado: EstadoPedido;
  historial: Cambio[];
  observaciones: string;
};
export type Cuota = { numero: number; vence: string; importe: number };
export type Venta = {
  id: number;
  clave: string;
  clienteId: number | null;
  pedidoId: number | null;
  fecha: string;
  confirmada: string | null;
  lineas: LineaVenta[];
  promociones: PromocionAplicada[];
  subtotal: number;
  descuento: number;
  envio: number;
  total: number;
  estado: "pendiente" | "confirmada" | "cancelada";
  condicion: "contado" | "credito";
  numeroCuotas: number;
  cuotas: Cuota[];
  vencimientoPago: string | null;
  reservas: ReservaLote[];
  nombreComprobante: string;
  nit: string;
  responsable: string;
};
export type MedioPago = "efectivo" | "qr" | "transferencia" | "tarjeta";
export type Pago = {
  id: number;
  ventaId: number;
  fecha: string;
  importe: number;
  medio: MedioPago;
  estado: "pendiente" | "confirmado" | "rechazado";
  comprobante: string;
  responsable: string;
  revisor: string;
  fechaRevision: string | null;
  motivoRechazo: string;
};
export type Reembolso = {
  id: number;
  pagoId: number;
  pedidoId: number | null;
  ventaId: number;
  importe: number;
  medio: MedioPago;
  estado: "pendiente" | "completado";
  fecha: string;
  responsable: string;
};
export type Envio = { fecha: string; canal: "correo" | "whatsapp"; destino: string; resultado: "simulado" | "fallido" };
export type Comprobante = {
  id: number;
  numero: string;
  ventaId: number;
  fecha: string;
  nombre: string;
  nit: string;
  lineas: LineaVenta[];
  subtotal: number;
  descuento: number;
  envio: number;
  total: number;
  estadoPago: string;
  envios: Envio[];
};
export type Notificacion = {
  id: number;
  clienteId: number;
  pedidoId: number;
  fecha: string;
  texto: string;
  canal: Cliente["canal"];
  resultado: "simulado";
};

export type TipoActivo = { id: number; nombre: string; valor: number; estado: EstadoRegistro };
export type Devolucion = { fecha: string; cantidad: number; condicion: string; responsable: string };
export type Cargo = {
  id: number;
  fecha: string;
  cantidad: number;
  importe: number;
  motivo: string;
  responsable: string;
  pagos: { fecha: string; importe: number; medio: MedioPago; responsable: string }[];
};
export type Prestamo = {
  id: number;
  clienteId: number;
  tipoActivoId: number;
  cantidad: number;
  valorUnitario: number;
  fecha: string;
  plazo: string | null;
  devoluciones: Devolucion[];
  cargos: Cargo[];
  responsable: string;
};

export type Vehiculo = {
  id: number;
  placa: string;
  marca: string;
  modelo: string;
  tipo: string;
  capacidad: number;
  kilometraje: number;
  soat: string;
  estado: "operativo" | "mantenimiento" | "inactivo";
};
export type Repartidor = { id: number; empleadoId: number; nombre: string; telefono: string; licencia: string; zona: string; estado: EstadoRegistro };
export type Asignacion = { id: number; vehiculoId: number; repartidorId: number; inicio: string; fin: string | null };
export type Carga = ReservaLote & { pedidoId: number; entregada: number; retornada: number; perdida: number };
export type Recorrido = {
  id: number;
  asignacionId: number;
  fecha: string;
  estado: "planificado" | "en_ruta" | "cerrado" | "cancelado";
  pedidos: number[];
  distanciaKm: number;
  carga: Carga[];
  justificacion: string;
  cierre: string | null;
  responsable: string;
};
export type Entrega = {
  id: number;
  pedidoId: number;
  recorridoId: number;
  estado: "asignada" | "en_camino" | "en_atencion" | "entregada" | "fallida";
  historial: Cambio[];
  resolucion: string;
};

export type AlertaRegistrada = { clave: string; tipo: string; texto: string; fecha: string };
export type Atencion = { clave: string; fecha: string; responsable: string; observacion: string };
export type Auditoria = {
  id: number;
  fecha: string;
  responsable: string;
  operacion: string;
  entidad: string;
  registro: string;
  antes: string;
  despues: string;
};

export type Estado = {
  version: number;
  secuencias: Record<string, number>;
  roles: Rol[];
  empleados: Empleado[];
  familias: Familia[];
  productos: Producto[];
  depositos: Deposito[];
  lotes: Lote[];
  existencias: Existencia[];
  movimientos: Movimiento[];
  ajustes: Ajuste[];
  insumos: Insumo[];
  existenciasInsumo: ExistenciaInsumo[];
  proveedores: Proveedor[];
  compras: Compra[];
  ordenes: OrdenProduccion[];
  clientes: Cliente[];
  zonas: Zona[];
  tarifas: Tarifa[];
  promociones: Promocion[];
  pedidos: Pedido[];
  ventas: Venta[];
  pagos: Pago[];
  reembolsos: Reembolso[];
  comprobantes: Comprobante[];
  notificaciones: Notificacion[];
  tiposActivo: TipoActivo[];
  prestamos: Prestamo[];
  vehiculos: Vehiculo[];
  repartidores: Repartidor[];
  asignaciones: Asignacion[];
  recorridos: Recorrido[];
  entregas: Entrega[];
  alertas: AlertaRegistrada[];
  atenciones: Atencion[];
  auditoria: Auditoria[];
};
