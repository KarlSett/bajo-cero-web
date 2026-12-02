import { tieneLotesVencidos } from "./comercial";
import { disponible, existenciaInsumo, nombreUbicacion, vencido } from "./inventario";
import type { Estado } from "./tipos";
import { hoy, sumar, sumarDias } from "./util";

export type Alerta = { clave: string; tipo: string; texto: string; vista: string; urgente: boolean };

/** Las alertas se calculan con los datos actuales: siguen visibles hasta resolver su causa. */
export function alertasActivas(estado: Estado): Alerta[] {
  const alertas: Alerta[] = [];
  const agregar = (clave: string, tipo: string, texto: string, vista: string, urgente = false) =>
    alertas.push({ clave, tipo, texto, vista, urgente });

  for (const producto of estado.productos.filter(p => p.estado === "activo")) {
    const stock = disponible(estado, producto.id);
    if (stock <= producto.minimo) {
      agregar(`producto-${producto.id}`, "Producto con poco stock", `${producto.nombre} (${producto.presentacion}): quedan ${stock}; el mínimo es ${producto.minimo}.`, "inventario", !stock);
    }
  }
  for (const insumo of estado.insumos.filter(i => i.estado === "activo")) {
    const stock = existenciaInsumo(estado, insumo.id);
    if (stock <= insumo.minimo) {
      agregar(`insumo-${insumo.id}`, "Insumo con poco stock", `${insumo.nombre}: quedan ${stock} ${insumo.unidad}; el mínimo es ${insumo.minimo}.`, "insumos", !stock);
    }
  }
  for (const lote of estado.lotes.filter(l => l.vencimiento)) {
    const existencias = estado.existencias.filter(e => e.loteId === lote.id && e.fisica > 0);
    const producto = estado.productos.find(p => p.id === lote.productoId);
    if (!existencias.length || !producto) continue;
    const detalle = `${producto.nombre}, lote ${lote.codigo}: ${sumar(existencias, e => e.fisica)} en ${existencias.map(e => nombreUbicacion(estado, e.ubicacion)).join(", ")}.`;
    if (vencido(lote)) agregar(`vencido-${lote.id}`, "Lote vencido", `${detalle} Venció el ${lote.vencimiento}.`, "inventario", true);
    else if (lote.vencimiento! <= sumarDias(hoy(), producto.diasAlerta)) agregar(`por-vencer-${lote.id}`, "Lote por vencer", `${detalle} Vence el ${lote.vencimiento}.`, "inventario");
  }
  for (const venta of estado.ventas.filter(v => v.estado === "pendiente" && tieneLotesVencidos(estado, v))) {
    const nombre = venta.pedidoId ? `El pedido ${venta.pedidoId}` : `La venta ${venta.id}`;
    agregar(`reserva-${venta.id}`, "Reserva con lote vencido", `${nombre} no se puede entregar hasta reasignar sus lotes.`, venta.pedidoId ? "pedidos" : "ventas", true);
  }
  for (const entrega of estado.entregas.filter(e => e.estado === "fallida" && !e.resolucion)) {
    agregar(`entrega-${entrega.id}`, "Entrega fallida", `Pedido ${entrega.pedidoId}: ${entrega.historial.at(-1)?.nota}`, "reparto", true);
  }
  for (const recorrido of estado.recorridos) {
    const perdidas = sumar(recorrido.carga, c => c.perdida);
    const atendida = estado.atenciones.some(a => a.clave === `carga-${recorrido.id}`);
    if (perdidas && !atendida) agregar(`carga-${recorrido.id}`, "Incidencia de carga", `Recorrido ${recorrido.id}: ${perdidas} unidades perdidas. ${recorrido.justificacion}`, "reparto");
  }
  for (const vehiculo of estado.vehiculos.filter(v => v.estado !== "inactivo" && v.soat <= sumarDias(hoy(), 30))) {
    const pasado = vehiculo.soat < hoy();
    agregar(`soat-${vehiculo.id}`, pasado ? "SOAT vencido" : "SOAT por vencer", `${vehiculo.placa}: ${pasado ? "venció" : "vence"} el ${vehiculo.soat}.`, "vehiculos", pasado);
  }
  for (const alerta of estado.alertas) agregar(alerta.clave, alerta.tipo, alerta.texto, "produccion", true);
  return alertas.sort((a, b) => Number(b.urgente) - Number(a.urgente));
}
