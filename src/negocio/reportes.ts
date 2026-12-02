import { enRevision, estadoPago, estadoPrestamo, ganancia, pagadoDe, pagosDe, pendientePrestamo, resumenCliente, saldoDe, ventasConfirmadas } from "./comercial";
import { existenciaInsumo, libre, nombreUbicacion, vencido } from "./inventario";
import type { Estado, Venta } from "./tipos";
import { dia, hoy, redondear, sumar, sumarDias } from "./util";

export type Celda = string | number;
export type Filtros = { desde: string; hasta: string; buscar: string; orden: "unidades" | "importe" };
export type Reporte = { columnas: string[]; filas: Celda[][] };
type Definicion = {
  nombre: string;
  detalle: string;
  permiso: string;
  usaFechas: boolean;
  generar: (estado: Estado, filtros: Filtros) => Reporte;
};

const cliente = (e: Estado, id: number | null) => e.clientes.find(c => c.id === id)?.nombre ?? "Cliente del local";
const producto = (e: Estado, id: string) => {
  const p = e.productos.find(item => item.id === id);
  return p ? `${p.nombre} (${p.presentacion})` : id;
};
const entre = (fecha: string, f: Filtros) => dia(fecha) >= f.desde && dia(fecha) <= f.hasta;
const medios = (e: Estado, v: Venta) =>
  [...new Set(pagosDe(e, v.id).filter(p => p.estado === "confirmado").map(p => p.medio))].join(", ") || "Sin pagos";

/** El descuento de cada venta ya está repartido por línea. El envío se muestra aparte. */
function ventasPorProducto(estado: Estado, filtros: Filtros) {
  const grupos = new Map<string, { unidades: number; bruto: number; descuento: number; costo: number }>();
  for (const linea of ventasConfirmadas(estado, filtros.desde, filtros.hasta).flatMap(v => v.lineas)) {
    const grupo = grupos.get(linea.productoId) ?? { unidades: 0, bruto: 0, descuento: 0, costo: 0 };
    grupo.unidades += linea.cantidad;
    grupo.bruto = redondear(grupo.bruto + linea.precio * linea.cantidad);
    grupo.descuento = redondear(grupo.descuento + linea.descuento);
    grupo.costo = redondear(grupo.costo + linea.costo);
    grupos.set(linea.productoId, grupo);
  }
  return [...grupos].map(([id, g]) => ({ id, ...g, neto: redondear(g.bruto - g.descuento) }));
}

export const reportes: Record<string, Definicion> = {
  ventas: {
    nombre: "Ventas", detalle: "Ventas confirmadas, productos, cobros e importes netos.", permiso: "ventas.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Venta", "Fecha", "Cliente", "Productos", "Unidades", "Bruto", "Descuento", "Envío", "Total neto", "Medios", "Cobro"],
      filas: ventasConfirmadas(e, f.desde, f.hasta).map(v => [
        v.id, dia(v.confirmada!), cliente(e, v.clienteId), v.lineas.map(l => l.nombre).join(", "), sumar(v.lineas, l => l.cantidad),
        v.subtotal, v.descuento, v.envio, v.total, medios(e, v), estadoPago(e, v),
      ]),
    }),
  },
  masVendidos: {
    nombre: "Productos más vendidos", detalle: "Se puede ordenar por unidades o importe neto.", permiso: "ventas.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Producto", "Unidades", "Bruto", "Descuento", "Importe neto"],
      filas: ventasPorProducto(e, f)
        .sort((a, b) => (f.orden === "importe" ? b.neto - a.neto : b.unidades - a.unidades))
        .map(p => [producto(e, p.id), p.unidades, p.bruto, p.descuento, p.neto]),
    }),
  },
  clientes: {
    nombre: "Clientes frecuentes", detalle: "Cantidad de compras y total por cliente.", permiso: "clientes.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Cliente", "Teléfono", "Compras", "Total comprado"],
      filas: e.clientes
        .map(c => ({ c, ventas: ventasConfirmadas(e, f.desde, f.hasta).filter(v => v.clienteId === c.id) }))
        .filter(fila => fila.ventas.length)
        .sort((a, b) => b.ventas.length - a.ventas.length)
        .map(({ c, ventas }) => [c.nombre, c.telefono, ventas.length, redondear(sumar(ventas, v => v.total))]),
    }),
  },
  ganancia: {
    nombre: "Ganancia bruta", detalle: "Importe neto menos el costo histórico de los lotes vendidos.", permiso: "produccion.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Venta", "Fecha", "Neto sin envío", "Costo", "Ganancia bruta"],
      filas: ventasConfirmadas(e, f.desde, f.hasta).map(v => [
        v.id, dia(v.confirmada!), redondear(v.subtotal - v.descuento), redondear(sumar(v.lineas, l => l.costo)), ganancia(v),
      ]),
    }),
  },
  produccion: {
    nombre: "Producción y costos", detalle: "Cantidades, pérdidas, lotes y costos.", permiso: "produccion.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Orden", "Planificada", "Lote", "Producto", "Estado", "Prevista", "Obtenida", "Aprobada", "Perdida", "Motivo", "Costo total", "Costo unitario"],
      filas: e.ordenes.filter(o => entre(o.fin ?? o.planificada, f)).map(o => [
        o.id, o.planificada, o.codigoLote, producto(e, o.productoId), o.estado, o.cantidad, o.aprobadas + o.rechazadas,
        o.aprobadas, o.rechazadas, o.motivoPerdida || "—", o.costoTotal, o.costoUnitario ?? "—",
      ]),
    }),
  },
  inventario: {
    nombre: "Inventario", detalle: "Cantidades físicas, reservadas, disponibles y no aptas.", permiso: "inventario.leer", usaFechas: false,
    generar: e => ({
      columnas: ["Tipo", "Artículo", "Ubicación", "Lote", "Física", "Reservada", "Disponible", "No apta"],
      filas: [
        ...e.existencias.filter(x => x.fisica).map(x => {
          const lote = e.lotes.find(l => l.id === x.loteId)!;
          const noApta = vencido(lote) ? x.fisica - x.reservada : x.noApta;
          const vendible = x.ubicacion.startsWith("D") && !vencido(lote);
          return ["Producto", producto(e, lote.productoId), nombreUbicacion(e, x.ubicacion), lote.codigo, x.fisica, x.reservada, vendible ? libre(x) : 0, noApta];
        }),
        ...e.existenciasInsumo.map(x => {
          const insumo = e.insumos.find(i => i.id === x.insumoId)!;
          return ["Insumo", `${insumo.nombre} (${insumo.unidad})`, nombreUbicacion(e, `D${x.depositoId}`), "—", x.cantidad, 0, x.cantidad, 0];
        }),
      ],
    }),
  },
  insumos: {
    nombre: "Insumos", detalle: "Existencia total, mínimo y costo promedio.", permiso: "insumos.leer", usaFechas: false,
    generar: e => ({
      columnas: ["Insumo", "Unidad", "Existencia", "Mínimo", "Costo promedio"],
      filas: e.insumos.map(i => [i.nombre, i.unidad, existenciaInsumo(e, i.id), i.minimo, i.costoPromedio]),
    }),
  },
  reparto: {
    nombre: "Reparto", detalle: "Entregas, recorridos, vehículos, incidencias y cierre de carga.", permiso: "reparto.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Recorrido", "Fecha", "Vehículo", "Repartidor", "Pedido", "Entrega", "Detalle", "Entregadas", "Devueltas", "Perdidas"],
      filas: e.recorridos.filter(r => entre(r.fecha, f)).flatMap(r => {
        const asignacion = e.asignaciones.find(a => a.id === r.asignacionId);
        const placa = e.vehiculos.find(v => v.id === asignacion?.vehiculoId)?.placa ?? "—";
        const repartidor = e.repartidores.find(x => x.id === asignacion?.repartidorId)?.nombre ?? "—";
        return r.pedidos.map(id => {
          const entrega = e.entregas.find(x => x.recorridoId === r.id && x.pedidoId === id);
          const carga = r.carga.filter(c => c.pedidoId === id);
          return [
            r.id, r.fecha, placa, repartidor, id, entrega?.estado ?? r.estado, entrega?.historial.at(-1)?.nota || entrega?.resolucion || "—",
            sumar(carga, c => c.entregada), sumar(carga, c => c.retornada), sumar(carga, c => c.perdida),
          ];
        });
      }),
    }),
  },
  cobrar: {
    nombre: "Cuentas por cobrar", detalle: "Deudas, pedidos por entregar y cargos por separado.", permiso: "ventas.leer", usaFechas: false,
    generar: e => ({
      columnas: ["Cliente", "Concepto", "Referencia", "Vence", "Total", "Pagado", "En revisión", "Saldo"],
      filas: e.clientes.flatMap(c => [
        ...resumenCliente(e, c.id).ventas.filter(v => saldoDe(e, v) > 0).map(v => [
          c.nombre, v.estado === "confirmada" ? "Deuda" : "Pedido o venta por entregar", `Venta ${v.id}`, v.vencimientoPago ?? "—",
          v.total, pagadoDe(e, v.id), enRevision(e, v.id), saldoDe(e, v),
        ]),
        ...e.prestamos.filter(p => p.clienteId === c.id).flatMap(p => p.cargos.flatMap(x => {
          const pagado = redondear(sumar(x.pagos, pago => pago.importe));
          return pagado < x.importe ? [[c.nombre, "Cargo de reposición", `Préstamo ${p.id}`, "—", x.importe, pagado, 0, redondear(x.importe - pagado)]] : [];
        })),
      ]),
    }),
  },
  prestamos: {
    nombre: "Envases y equipos prestados", detalle: "Entregados, devueltos, pendientes, vencidos y con cargo.", permiso: "prestamos.leer", usaFechas: false,
    generar: e => ({
      columnas: ["Cliente", "Envase o equipo", "Fecha", "Plazo", "Estado", "Entregados", "Devueltos", "Con cargo", "Pendientes"],
      filas: e.prestamos.map(p => [
        cliente(e, p.clienteId), e.tiposActivo.find(t => t.id === p.tipoActivoId)?.nombre ?? "—", dia(p.fecha), p.plazo ?? "Sin plazo",
        estadoPrestamo(p), p.cantidad, sumar(p.devoluciones, d => d.cantidad), sumar(p.cargos, c => c.cantidad), pendientePrestamo(p),
      ]),
    }),
  },
  promociones: {
    nombre: "Promociones", detalle: "Ventas y descuentos de cada promoción.", permiso: "promociones.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Promoción", "Condiciones", "Venta", "Fecha", "Cliente", "Descuento", "Total de la venta"],
      filas: ventasConfirmadas(e, f.desde, f.hasta).flatMap(v =>
        v.promociones.map(p => [p.nombre, p.condiciones, v.id, dia(v.confirmada!), cliente(e, v.clienteId), p.descuento, v.total])),
    }),
  },
  vencimientos: {
    nombre: "Vencimientos", detalle: "Lotes vencidos o próximos a vencer.", permiso: "inventario.leer", usaFechas: false,
    generar: e => ({
      columnas: ["Producto", "Lote", "Elaboración", "Vencimiento", "Estado", "Ubicación", "Cantidad"],
      filas: e.lotes.filter(l => l.vencimiento).flatMap(l => {
        const dias = e.productos.find(p => p.id === l.productoId)?.diasAlerta ?? 0;
        if (l.vencimiento! > sumarDias(hoy(), dias)) return [];
        return e.existencias.filter(x => x.loteId === l.id && x.fisica).map(x => [
          producto(e, l.productoId), l.codigo, l.elaboracion, l.vencimiento!, vencido(l) ? "Vencido" : "Por vencer", nombreUbicacion(e, x.ubicacion), x.fisica,
        ]);
      }),
    }),
  },
  movimientos: {
    nombre: "Movimientos de inventario", detalle: "Entradas, salidas, traslados y ajustes.", permiso: "inventario.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Fecha", "Tipo", "Artículo", "Lote", "Cantidad", "Origen", "Destino", "Motivo", "Operación", "Responsable"],
      filas: e.movimientos.filter(m => entre(m.fecha, f)).reverse().map(m => [
        dia(m.fecha), m.tipo,
        m.articulo === "producto" ? producto(e, m.articuloId) : e.insumos.find(i => String(i.id) === m.articuloId)?.nombre ?? m.articuloId,
        e.lotes.find(l => l.id === m.loteId)?.codigo ?? "—", m.cantidad,
        nombreUbicacion(e, m.origen) || "—", nombreUbicacion(e, m.destino) || "—", m.motivo, m.operacion, m.responsable,
      ]),
    }),
  },
  compras: {
    nombre: "Compras", detalle: "Cantidades solicitadas, recibidas y pendientes.", permiso: "compras.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Compra", "Fecha", "Proveedor", "Estado", "Insumo", "Solicitada", "Recibida", "Pendiente", "Costo unitario", "Costo total"],
      filas: e.compras.filter(c => entre(c.fecha, f)).flatMap(c => c.lineas.map(l => [
        c.id, c.fecha, e.proveedores.find(p => p.id === c.proveedorId)?.razonSocial ?? "—", c.estado,
        e.insumos.find(i => i.id === l.insumoId)?.nombre ?? "—", l.cantidad, l.recibida,
        c.estado === "cancelada" ? 0 : redondear(l.cantidad - l.recibida), l.costo, redondear(l.cantidad * l.costo),
      ])),
    }),
  },
  cancelaciones: {
    nombre: "Cancelaciones y reembolsos", detalle: "Motivos, responsables y dinero por devolver.", permiso: "pedidos.leer", usaFechas: true,
    generar: (e, f) => ({
      columnas: ["Pedido", "Fecha", "Cliente", "Motivo", "Responsable", "Pagado", "Reembolsado", "Pendiente"],
      filas: e.pedidos.flatMap(p => {
        const cambio = p.historial.at(-1);
        if (p.estado !== "cancelado" || !cambio || !entre(cambio.fecha, f)) return [];
        const pagado = sumar(pagosDe(e, p.ventaId).filter(x => x.estado === "confirmado"), x => x.importe);
        const total = (estado: string) => sumar(e.reembolsos.filter(r => r.ventaId === p.ventaId && r.estado === estado), r => r.importe);
        return [[p.id, dia(cambio.fecha), cliente(e, p.clienteId), cambio.nota, cambio.responsable, pagado, total("completado"), total("pendiente")]];
      }),
    }),
  },
  vehiculos: {
    nombre: "Vehículos y SOAT", detalle: "Flota, capacidad, SOAT y repartidor actual.", permiso: "vehiculos.leer", usaFechas: false,
    generar: e => ({
      columnas: ["Placa", "Marca y modelo", "Capacidad (kg)", "Kilometraje", "SOAT vence", "Estado", "Repartidor"],
      filas: e.vehiculos.map(v => {
        const asignacion = e.asignaciones.find(a => a.vehiculoId === v.id && !a.fin);
        return [v.placa, `${v.marca} ${v.modelo}`, v.capacidad, v.kilometraje, v.soat, v.estado, e.repartidores.find(r => r.id === asignacion?.repartidorId)?.nombre ?? "Sin asignar"];
      }),
    }),
  },
  equipo: {
    nombre: "Empleados y roles", detalle: "Cuentas, estado y roles vigentes.", permiso: "empleados.leer", usaFechas: false,
    generar: e => ({
      columnas: ["Empleado", "CI", "Usuario", "Estado", "Roles vigentes"],
      filas: e.empleados.map(x => [
        `${x.nombres} ${x.apellidos}`, x.ci, x.nombreUsuario, x.estado,
        x.roles.filter(r => r.vigente).map(r => r.nombre).join(", ") || "Sin rol vigente",
      ]),
    }),
  },
};

export function generarReporte(estado: Estado, tipo: string, filtros: Filtros): Reporte {
  const reporte = reportes[tipo].generar(estado, filtros);
  const texto = filtros.buscar.trim().toLowerCase();
  if (!texto) return reporte;
  return { ...reporte, filas: reporte.filas.filter(fila => fila.some(celda => String(celda).toLowerCase().includes(texto))) };
}
