import type { Estado, Existencia, Lote, Movimiento, ReservaLote } from "./tipos";
import { ahora, buscar, exigir, hoy, precisar, siguienteId, sumar } from "./util";

export const ubicacionDeposito = (id: number) => `D${id}`;
export const ubicacionVehiculo = (id: number) => `V${id}`;

export function nombreUbicacion(estado: Estado, ubicacion: string) {
  const id = Number(ubicacion.slice(1));
  if (ubicacion.startsWith("D")) return estado.depositos.find(d => d.id === id)?.nombre ?? ubicacion;
  if (ubicacion.startsWith("V")) return `Vehículo ${estado.vehiculos.find(v => v.id === id)?.placa ?? id}`;
  return ubicacion;
}

export const vencido = (lote: Lote) => !!lote.vencimiento && lote.vencimiento < hoy();
export const libre = (e: Existencia) => e.fisica - e.reservada - e.noApta;

/** Existencias vendibles: depósito activo, lote sin vencer y unidades libres. */
export function vendibles(estado: Estado, productoId: string) {
  const depositos = new Set(estado.depositos.filter(d => d.estado === "activo").map(d => ubicacionDeposito(d.id)));
  const lotes = new Map(estado.lotes.filter(l => l.productoId === productoId && !vencido(l)).map(l => [l.id, l]));
  return estado.existencias
    .filter(e => lotes.has(e.loteId) && depositos.has(e.ubicacion) && libre(e) > 0)
    .map(existencia => ({ existencia, lote: lotes.get(existencia.loteId)! }));
}

export const disponible = (estado: Estado, productoId: string) =>
  sumar(vendibles(estado, productoId), fila => libre(fila.existencia));

/** Reserva primero el lote que vence antes; si no vence, el que ingresó primero. */
export function reservar(estado: Estado, productoId: string, cantidad: number): ReservaLote[] {
  const producto = buscar(estado.productos, productoId, "el producto");
  const filas = vendibles(estado, productoId).sort((a, b) =>
    (a.lote.vencimiento ?? "9999").localeCompare(b.lote.vencimiento ?? "9999") || a.lote.ingreso.localeCompare(b.lote.ingreso));
  const total = sumar(filas, fila => libre(fila.existencia));
  exigir(total >= cantidad, `Solo hay ${total} disponibles de «${producto.nombre}» (${producto.presentacion}).`);

  const reservas: ReservaLote[] = [];
  let faltan = cantidad;
  for (const { existencia, lote } of filas) {
    if (!faltan) break;
    const tomada = Math.min(faltan, libre(existencia));
    existencia.reservada += tomada;
    faltan -= tomada;
    reservas.push({ productoId, loteId: lote.id, ubicacion: existencia.ubicacion, cantidad: tomada });
  }
  return reservas;
}

export function existenciaDe(estado: Estado, loteId: number, ubicacion: string) {
  let existencia = estado.existencias.find(e => e.loteId === loteId && e.ubicacion === ubicacion);
  if (!existencia) {
    existencia = { loteId, ubicacion, fisica: 0, reservada: 0, noApta: 0 };
    estado.existencias.push(existencia);
  }
  return existencia;
}

export function liberar(estado: Estado, reservas: ReservaLote[]) {
  for (const reserva of reservas) {
    const existencia = existenciaDe(estado, reserva.loteId, reserva.ubicacion);
    exigir(existencia.reservada >= reserva.cantidad, "La reserva no coincide con las existencias. Revisa el inventario.");
    existencia.reservada -= reserva.cantidad;
  }
}

export function registrarMovimiento(estado: Estado, datos: Omit<Movimiento, "id" | "fecha">) {
  estado.movimientos.push({ id: siguienteId(estado, "movimientos"), fecha: ahora(), ...datos });
}

type Contexto = { tipo: string; motivo: string; responsable: string; operacion: string };

/** Quita del inventario unidades reservadas (venta o pérdida). */
export function consumirReserva(estado: Estado, reserva: ReservaLote, contexto: Contexto) {
  const existencia = existenciaDe(estado, reserva.loteId, reserva.ubicacion);
  exigir(
    existencia.reservada >= reserva.cantidad && existencia.fisica >= reserva.cantidad,
    "La reserva no coincide con las existencias. Revisa el inventario.",
  );
  existencia.reservada -= reserva.cantidad;
  existencia.fisica -= reserva.cantidad;
  registrarMovimiento(estado, {
    ...contexto, articulo: "producto", articuloId: reserva.productoId, loteId: reserva.loteId,
    cantidad: reserva.cantidad, origen: reserva.ubicacion, destino: "",
  });
}

/** Traslada unidades reservadas sin cambiar el total ni liberar la reserva. */
export function trasladarReserva(estado: Estado, reserva: ReservaLote, destino: string, contexto: Contexto): ReservaLote {
  consumirReserva(estado, reserva, contexto);
  estado.movimientos[estado.movimientos.length - 1].destino = destino;
  const llegada = existenciaDe(estado, reserva.loteId, destino);
  llegada.fisica += reserva.cantidad;
  llegada.reservada += reserva.cantidad;
  return { ...reserva, ubicacion: destino };
}

export const existenciaInsumo = (estado: Estado, insumoId: number) =>
  precisar(sumar(estado.existenciasInsumo.filter(e => e.insumoId === insumoId), e => e.cantidad));

/** Suma un insumo y actualiza su costo promedio ponderado. */
export function ingresarInsumo(estado: Estado, insumoId: number, depositoId: number, cantidad: number, costo: number, contexto: Contexto) {
  const insumo = buscar(estado.insumos, insumoId, "el insumo");
  const anterior = existenciaInsumo(estado, insumoId);
  insumo.costoPromedio = precisar((anterior * insumo.costoPromedio + cantidad * costo) / (anterior + cantidad));
  const fila = estado.existenciasInsumo.find(e => e.insumoId === insumoId && e.depositoId === depositoId);
  if (fila) fila.cantidad = precisar(fila.cantidad + cantidad);
  else estado.existenciasInsumo.push({ insumoId, depositoId, cantidad });
  registrarMovimiento(estado, {
    ...contexto, articulo: "insumo", articuloId: String(insumoId), loteId: null,
    cantidad, origen: "", destino: ubicacionDeposito(depositoId),
  });
}

export function consumirInsumo(estado: Estado, insumoId: number, cantidad: number, contexto: Contexto) {
  const insumo = buscar(estado.insumos, insumoId, "el insumo");
  const total = existenciaInsumo(estado, insumoId);
  exigir(total >= cantidad, `Faltan ${precisar(cantidad - total)} ${insumo.unidad} de «${insumo.nombre}».`);
  const usados: { depositoId: number; cantidad: number; costo: number }[] = [];
  let faltan = cantidad;
  for (const fila of estado.existenciasInsumo.filter(e => e.insumoId === insumoId && e.cantidad > 0)) {
    if (faltan <= 0) break;
    const tomada = precisar(Math.min(faltan, fila.cantidad));
    fila.cantidad = precisar(fila.cantidad - tomada);
    faltan = precisar(faltan - tomada);
    usados.push({ depositoId: fila.depositoId, cantidad: tomada, costo: insumo.costoPromedio });
    registrarMovimiento(estado, {
      ...contexto, articulo: "insumo", articuloId: String(insumoId), loteId: null,
      cantidad: tomada, origen: ubicacionDeposito(fila.depositoId), destino: "",
    });
  }
  return usados;
}
