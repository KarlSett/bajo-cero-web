import { consumirReserva, disponible, liberar, vencido } from "./inventario";
import type { Actor, Cliente, Cuota, Estado, LineaSolicitada, LineaVenta, Pago, Pedido, Prestamo, Promocion, PromocionAplicada, Punto, Venta } from "./tipos";
import { ahora, buscar, dentroDe, dia, enteroPositivo, exigir, hoy, redondear, siguienteId, sumar, sumarDias, sumarMeses } from "./util";

export const promocionVigente = (p: Promocion, fecha = hoy()) => p.estado === "activo" && p.inicio <= fecha && p.fin >= fecha;

type Descuento = { aplicada: PromocionAplicada; porLinea: number[] };

function calcularPromocion(promocion: Promocion, lineas: LineaVenta[]): Descuento | null {
  const incluidas = lineas.map(l => promocion.productos.includes(l.productoId));
  const cantidad = sumar(lineas.filter((_, i) => incluidas[i]), l => l.cantidad);
  const base = redondear(sumar(lineas.filter((_, i) => incluidas[i]), l => l.precio * l.cantidad));
  if (!base || cantidad < promocion.cantidadMinima) return null;
  const descuento = redondear(promocion.tipo === "porcentaje" ? (base * promocion.valor) / 100 : promocion.valor);
  if (descuento <= 0 || descuento > base) return null;

  // Reparte el descuento por línea; la última recibe la diferencia del redondeo.
  const ultima = incluidas.lastIndexOf(true);
  let repartido = 0;
  const porLinea = lineas.map((linea, i) => {
    if (!incluidas[i]) return 0;
    const parte = i === ultima ? redondear(descuento - repartido) : redondear((descuento * linea.precio * linea.cantidad) / base);
    repartido = redondear(repartido + parte);
    return parte;
  });
  const valor = promocion.tipo === "porcentaje" ? `${promocion.valor} %` : `Bs ${promocion.valor.toFixed(2)}`;
  const condiciones = `${valor} desde ${promocion.cantidadMinima} unidades, del ${promocion.inicio} al ${promocion.fin}`;
  return { aplicada: { promocionId: promocion.id, nombre: promocion.nombre, condiciones, descuento }, porLinea };
}

/** Elige el mejor descuento: una promoción sola o todas las combinables. Nunca deja una línea en negativo. */
export function aplicarPromociones(promociones: Promocion[], lineas: LineaVenta[]): Descuento[] {
  const candidatas = promociones.filter(p => promocionVigente(p)).flatMap(p => {
    const descuento = calcularPromocion(p, lineas);
    return descuento ? [{ combinable: p.combinable, descuento }] : [];
  });
  const acumulado = lineas.map(() => 0);
  const combinadas = candidatas.filter(c => c.combinable).map(c => c.descuento)
    .sort((a, b) => b.aplicada.descuento - a.aplicada.descuento)
    .filter(d => {
      const cabe = d.porLinea.every((valor, i) => redondear(acumulado[i] + valor) <= redondear(lineas[i].precio * lineas[i].cantidad));
      if (cabe) d.porLinea.forEach((valor, i) => { acumulado[i] = redondear(acumulado[i] + valor); });
      return cabe;
    });
  const opciones = [combinadas, ...candidatas.map(c => [c.descuento])];
  const total = (opcion: Descuento[]) => sumar(opcion, d => d.aplicada.descuento);
  return opciones.reduce((mejor, opcion) => (total(opcion) > total(mejor) ? opcion : mejor), [] as Descuento[]);
}

export const tarifaVigente = (estado: Estado, zonaId: number) => estado.tarifas.find(t => t.zonaId === zonaId && !t.fin);

/** Busca una zona activa, con tarifa, que contenga el punto. */
export function cobertura(estado: Estado, punto: Punto) {
  for (const zona of estado.zonas) {
    const tarifa = tarifaVigente(estado, zona.id);
    if (zona.estado === "activo" && tarifa && dentroDe(punto, zona.limites)) return { zona, tarifa };
  }
  return null;
}

/** Calcula precios, promociones y envío. La usan el pedido web y la venta en el local. */
export function cotizar(estado: Estado, solicitadas: LineaSolicitada[], destino: Punto | null = null) {
  exigir(solicitadas.length, "Agrega al menos un producto.");
  exigir(new Set(solicitadas.map(l => l.productoId)).size === solicitadas.length, "Hay un producto repetido. Une sus cantidades.");
  const lineas: LineaVenta[] = solicitadas.map(({ productoId, cantidad }) => {
    const producto = buscar(estado.productos, productoId, "uno de los productos");
    exigir(producto.estado === "activo", `«${producto.nombre}» ya no está a la venta. Quítalo para continuar.`);
    exigir(enteroPositivo(cantidad) && cantidad <= 999, `Revisa la cantidad de «${producto.nombre}» (de 1 a 999).`);
    const stock = disponible(estado, productoId);
    exigir(stock >= cantidad, `Solo hay ${stock} disponibles de «${producto.nombre}» (${producto.presentacion}).`);
    return { productoId, cantidad, nombre: producto.nombre, presentacion: producto.presentacion, precio: producto.precio, descuento: 0, costo: 0 };
  });
  const descuentos = aplicarPromociones(estado.promociones, lineas);
  lineas.forEach((linea, i) => { linea.descuento = redondear(sumar(descuentos, d => d.porLinea[i])); });

  const zona = destino && cobertura(estado, destino);
  exigir(!destino || zona, "Esta ubicación está fuera de nuestra zona de entrega. Puedes elegir otra dirección o retirar en el local.");
  const subtotal = redondear(sumar(lineas, l => l.precio * l.cantidad));
  const descuento = redondear(sumar(lineas, l => l.descuento));
  const envio = zona ? zona.tarifa.costo : 0;
  return {
    lineas, promociones: descuentos.map(d => d.aplicada), subtotal, descuento, envio,
    total: redondear(subtotal - descuento + envio), zona: zona ? zona.zona.nombre : "",
  };
}

export const pagosDe = (estado: Estado, ventaId: number) => estado.pagos.filter(p => p.ventaId === ventaId);
export const pagadoDe = (estado: Estado, ventaId: number) => redondear(
  sumar(pagosDe(estado, ventaId).filter(p => p.estado === "confirmado"), p => p.importe) -
  sumar(estado.reembolsos.filter(r => r.ventaId === ventaId && r.estado === "completado"), r => r.importe));
export const enRevision = (estado: Estado, ventaId: number) =>
  redondear(sumar(pagosDe(estado, ventaId).filter(p => p.estado === "pendiente"), p => p.importe));
export const saldoDe = (estado: Estado, venta: Venta) =>
  venta.estado === "cancelada" ? 0 : Math.max(0, redondear(venta.total - pagadoDe(estado, venta.id)));

export function estadoPago(estado: Estado, venta: Venta) {
  if (venta.estado === "cancelada") return "anulado";
  if (!saldoDe(estado, venta)) return "pagado";
  return pagadoDe(estado, venta.id) > 0 ? "parcial" : "pendiente";
}

/** Una venta está vencida si ya pasó una fecha de pago y no se cubrió lo acordado hasta ese día. */
export function ventaVencida(estado: Estado, venta: Venta) {
  if (venta.estado !== "confirmada" || !saldoDe(estado, venta) || !venta.vencimientoPago) return false;
  if (!venta.cuotas.length) return venta.vencimientoPago < hoy();
  const porVencer = redondear(sumar(venta.cuotas.filter(c => c.vence >= hoy()), c => c.importe));
  return saldoDe(estado, venta) > porVencer;
}

export function resumenCliente(estado: Estado, clienteId: number) {
  const ventas = estado.ventas.filter(v => v.clienteId === clienteId);
  return {
    ventas,
    deuda: redondear(sumar(ventas.filter(v => v.estado === "confirmada"), v => saldoDe(estado, v))),
    porEntregar: redondear(sumar(ventas.filter(v => v.estado === "pendiente"), v => saldoDe(estado, v))),
    vencidas: ventas.filter(v => ventaVencida(estado, v)),
  };
}

export const creditoVigente = (cliente: Cliente | undefined) => {
  const ultimo = cliente?.creditos.at(-1);
  return ultimo?.estado === "habilitado" ? ultimo : null;
};

/** Comprueba si la venta se puede entregar: pagada o cubierta por un crédito autorizado. */
export function exigirCondicionDePago(estado: Estado, venta: Venta) {
  const saldo = saldoDe(estado, venta);
  if (!saldo) return null;
  const monto = `Bs ${saldo.toFixed(2)}`;
  exigir(venta.condicion === "credito", `Falta pagar ${monto}. Registra el pago o confirma el comprobante QR.`);
  const cliente = estado.clientes.find(c => c.id === venta.clienteId);
  const credito = creditoVigente(cliente);
  exigir(cliente && cliente.estado === "activo" && credito, `El cliente no tiene un crédito vigente para dejar ${monto} pendientes.`);
  const { deuda, vencidas } = resumenCliente(estado, cliente.id);
  exigir(!vencidas.length, "El cliente tiene pagos vencidos. Debe regularizarlos antes de usar su crédito.");
  exigir(redondear(deuda + saldo) <= credito.limite, `La deuda superaría el límite autorizado de Bs ${credito.limite.toFixed(2)}.`);
  return { credito, saldo };
}

function crearCuotas(saldo: number, cantidad: number): Cuota[] {
  const importe = redondear(Math.floor((saldo / cantidad) * 100) / 100);
  return Array.from({ length: cantidad }, (_, i) => ({
    numero: i + 1,
    vence: sumarMeses(hoy(), i + 1),
    importe: i + 1 < cantidad ? importe : redondear(saldo - importe * (cantidad - 1)),
  }));
}

/** Completa una venta pendiente: revisa el pago, registra la salida una sola vez y genera el comprobante. */
export function confirmarVenta(estado: Estado, venta: Venta, actor: Actor) {
  exigir(venta.estado === "pendiente", "Esta venta ya fue confirmada o cancelada.");
  exigir(!tieneLotesVencidos(estado, venta), "La reserva tiene un lote vencido. Reasigna los lotes antes de entregar.");
  for (const linea of venta.lineas) {
    const reservada = sumar(venta.reservas.filter(r => r.productoId === linea.productoId), r => r.cantidad);
    exigir(reservada === linea.cantidad, `La reserva de «${linea.nombre}» está incompleta.`);
  }
  const condicion = exigirCondicionDePago(estado, venta);
  if (condicion) {
    venta.cuotas = venta.numeroCuotas > 1 ? crearCuotas(condicion.saldo, venta.numeroCuotas) : [];
    venta.vencimientoPago = venta.cuotas.at(-1)?.vence ?? sumarDias(hoy(), condicion.credito.plazoDias);
    exigir(
      venta.vencimientoPago <= sumarDias(hoy(), condicion.credito.plazoDias),
      `Las cuotas superan el plazo autorizado de ${condicion.credito.plazoDias} días.`,
    );
  }
  for (const linea of venta.lineas) {
    const reservas = venta.reservas.filter(r => r.productoId === linea.productoId);
    linea.costo = redondear(sumar(reservas, r => r.cantidad * buscar(estado.lotes, r.loteId, "el lote").costoUnitario));
  }
  for (const reserva of venta.reservas) {
    consumirReserva(estado, reserva, { tipo: "venta", motivo: "Salida por venta", responsable: actor.nombre, operacion: `Venta ${venta.id}` });
  }
  venta.reservas = [];
  venta.estado = "confirmada";
  venta.confirmada = ahora();

  const id = siguienteId(estado, "comprobantes");
  estado.comprobantes.push({
    id, numero: `BC-${String(id).padStart(6, "0")}`, ventaId: venta.id, fecha: venta.confirmada,
    nombre: venta.nombreComprobante, nit: venta.nit, lineas: structuredClone(venta.lineas),
    subtotal: venta.subtotal, descuento: venta.descuento, envio: venta.envio, total: venta.total,
    estadoPago: estadoPago(estado, venta), envios: [],
  });
}

export const tieneLotesVencidos = (estado: Estado, venta: Venta) =>
  venta.reservas.some(r => vencido(buscar(estado.lotes, r.loteId, "el lote")));

/** Deja pendiente de reembolso un pago confirmado que todavía no tiene reembolso. */
export function crearReembolso(estado: Estado, pago: Pago, venta: Venta, actor: Actor) {
  const registrado = sumar(estado.reembolsos.filter(r => r.pagoId === pago.id), r => r.importe);
  const importe = redondear(pago.importe - registrado);
  if (importe <= 0) return;
  estado.reembolsos.push({
    id: siguienteId(estado, "reembolsos"), pagoId: pago.id, pedidoId: venta.pedidoId, ventaId: venta.id,
    importe, medio: pago.medio, estado: "pendiente", fecha: ahora(), responsable: actor.nombre,
  });
}

/** Cancela una venta no entregada, libera sus reservas y deja pendientes los reembolsos. */
export function cancelarVenta(estado: Estado, venta: Venta, actor: Actor) {
  exigir(venta.estado === "pendiente", "Solo se pueden cancelar ventas que todavía no se entregaron.");
  liberar(estado, venta.reservas);
  venta.reservas = [];
  venta.estado = "cancelada";
  for (const pago of pagosDe(estado, venta.id)) if (pago.estado === "confirmado") crearReembolso(estado, pago, venta, actor);
}

export function cambiarPedido(estado: Estado, pedido: Pedido, nuevo: Pedido["estado"], actor: Actor, nota = "") {
  pedido.estado = nuevo;
  pedido.historial.push({ estado: nuevo, fecha: ahora(), responsable: actor.nombre, nota });
  const cliente = estado.clientes.find(c => c.id === pedido.clienteId);
  if (!cliente) return;
  estado.notificaciones.push({
    id: siguienteId(estado, "notificaciones"), clienteId: cliente.id, pedidoId: pedido.id, fecha: ahora(),
    texto: textosPedido[nuevo], canal: cliente.canal, resultado: "simulado",
  });
}

const textosPedido: Record<Pedido["estado"], string> = {
  confirmado: "Recibimos tu pedido y reservamos tus productos.",
  en_preparacion: "Estamos preparando tu pedido.",
  listo: "Tu pedido está listo para salir.",
  listo_retiro: "Tu pedido está listo. Ya puedes retirarlo en el local.",
  despachado: "Tu pedido salió de nuestro depósito.",
  entregado: "Tu pedido fue entregado. ¡Gracias por elegirnos!",
  retirado: "Retiraste tu pedido. ¡Gracias por elegirnos!",
  entrega_fallida: "No pudimos entregar tu pedido. Lo revisaremos para coordinar una solución.",
  cancelado: "Tu pedido fue cancelado.",
};

export const pendientePrestamo = (p: Prestamo) =>
  p.cantidad - sumar(p.devoluciones, d => d.cantidad) - sumar(p.cargos, c => c.cantidad);
export function estadoPrestamo(p: Prestamo) {
  if (!pendientePrestamo(p)) return "cerrado";
  return p.plazo && p.plazo < hoy() ? "vencido" : "vigente";
}
export const ganancia = (venta: Venta) => redondear(sumar(venta.lineas, l => l.precio * l.cantidad - l.descuento - l.costo));
export const ventasConfirmadas = (estado: Estado, desde = "", hasta = "9999") =>
  estado.ventas.filter(v => v.estado === "confirmada" && v.confirmada && dia(v.confirmada) >= desde && dia(v.confirmada) <= hasta);
