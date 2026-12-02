import {
  cambiarPedido, cancelarVenta, confirmarVenta, cotizar, crearReembolso, enRevision, estadoPrestamo, pagadoDe, pendientePrestamo, saldoDe, tieneLotesVencidos, creditoVigente,
} from "../comercial";
import { liberar, reservar } from "../inventario";
import type { Actor, Cliente, Credito, Direccion, Estado, LineaSolicitada, MedioPago, Pedido, Promocion, Venta } from "../tipos";
import { ahora, buscar, correoValido, enteroPositivo, exigir, fechaValida, hoy, noNegativo, positivo, redondear, siguienteId, sumar, telefonoValido } from "../util";
import { accion } from "./base";

/** El cliente solo puede usar sus propios registros. */
function exigirPropio(actor: Actor, clienteId: number | null) {
  exigir(actor.tipo === "empleado" || actor.id === clienteId, "Este registro pertenece a otra cuenta.");
}

function crearVenta(
  estado: Estado,
  datos: Pick<Venta, "clave" | "clienteId" | "pedidoId" | "condicion" | "numeroCuotas" | "nombreComprobante" | "nit">,
  cotizacion: ReturnType<typeof cotizar>,
  actor: Actor,
) {
  exigir(!datos.nit || /^\d{5,15}$/.test(datos.nit), "El NIT debe tener entre 5 y 15 números.");
  const { lineas, promociones, subtotal, descuento, envio, total } = cotizacion;
  const venta: Venta = {
    ...datos, id: siguienteId(estado, "ventas"), fecha: ahora(), confirmada: null,
    lineas, promociones, subtotal, descuento, envio, total,
    estado: "pendiente", cuotas: [], vencimientoPago: null, responsable: actor.nombre,
    reservas: lineas.flatMap(l => reservar(estado, l.productoId, l.cantidad)),
  };
  estado.ventas.push(venta);
  return venta;
}

type DatosPago = { ventaId: number; importe: number; medio: MedioPago; comprobante?: string };

export function registrarPago(estado: Estado, { ventaId, importe, medio, comprobante = "" }: DatosPago, actor: Actor) {
  const venta = buscar(estado.ventas, ventaId, "la venta");
  exigirPropio(actor, venta.clienteId);
  exigir(actor.tipo === "empleado" || medio === "qr", "Desde la web solo puedes adjuntar pagos QR.");
  exigir(venta.estado !== "cancelada", "No se puede pagar una venta cancelada.");
  exigir(positivo(importe) && redondear(importe) === importe, "Ingresa un importe mayor a 0, con dos decimales como máximo.");
  const porCubrir = redondear(saldoDe(estado, venta) - enRevision(estado, ventaId));
  exigir(importe <= porCubrir, `El importe supera lo que falta pagar (Bs ${Math.max(0, porCubrir).toFixed(2)}, sin contar los pagos en revisión).`);
  exigir(medio !== "qr" || comprobante.startsWith("data:image/"), "Adjunta la imagen del comprobante QR.");
  estado.pagos.push({
    id: siguienteId(estado, "pagos"), ventaId, fecha: ahora(), importe, medio,
    estado: medio === "qr" ? "pendiente" : "confirmado", comprobante: medio === "qr" ? comprobante : "",
    responsable: actor.nombre, revisor: "", fechaRevision: null, motivoRechazo: "",
  });
}

const estadosCancelables: Pedido["estado"][] = ["confirmado", "en_preparacion", "listo", "listo_retiro"];
export const pedidoCancelable = (pedido: Pedido) => estadosCancelables.includes(pedido.estado);

export const siguienteEtapa = (pedido: Pedido): Pedido["estado"] | null => {
  if (pedido.estado === "confirmado") return "en_preparacion";
  if (pedido.estado === "en_preparacion") return pedido.modalidad === "retiro" ? "listo_retiro" : "listo";
  return null;
};

export function anularPedido(estado: Estado, pedido: Pedido, motivo: string, actor: Actor) {
  exigir(motivo.trim(), "Escribe el motivo de la cancelación.");
  for (const recorrido of estado.recorridos.filter(r => r.estado === "planificado")) {
    recorrido.pedidos = recorrido.pedidos.filter(id => id !== pedido.id);
    if (!recorrido.pedidos.length) recorrido.estado = "cancelado";
  }
  cancelarVenta(estado, buscar(estado.ventas, pedido.ventaId, "la venta"), actor);
  cambiarPedido(estado, pedido, "cancelado", actor, motivo.trim());
}

type DatosPedido = {
  clave: string;
  clienteId: number;
  lineas: LineaSolicitada[];
  modalidad: Pedido["modalidad"];
  direccionId: number | null;
  fechaEntrega: string;
  condicion: Venta["condicion"];
  comprobante: string;
  totalVisto: number;
  nombreComprobante: string;
  nit: string;
  observaciones: string;
};

type DatosVentaLocal = {
  clave: string;
  clienteId: number | null;
  lineas: LineaSolicitada[];
  condicion: Venta["condicion"];
  numeroCuotas: number;
  pago: { importe: number; medio: MedioPago; comprobante?: string } | null;
  totalVisto: number;
  nombreComprobante: string;
  nit: string;
};

type DatosCliente = Omit<Cliente, "id" | "direcciones" | "creditos"> & { id: number };

const mensajeTotal = "Los precios, las promociones o el envío cambiaron. Revisa el nuevo total antes de confirmar.";

export const accionesVentas = {
  "clientes.guardar": accion("clientes.gestionar", "Guardar cliente", (estado, datos: DatosCliente) => {
    guardarCliente(estado, datos);
  }),
  "clientes.actualizarPropio": accion("cliente", "Actualizar mis datos", (estado, datos: DatosCliente, actor) => {
    const actual = buscar(estado.clientes, actor.id, "tu cuenta");
    // El tipo, los documentos y el estado solo los cambia el personal autorizado.
    guardarCliente(estado, { ...actual, nombre: datos.nombre, telefono: datos.telefono, correo: datos.correo, canal: datos.canal });
  }),
  "direcciones.guardar": accion("clientes.gestionar", "Guardar dirección", guardarDireccion),
  "direcciones.guardarPropia": accion("cliente", "Guardar mi dirección", guardarDireccion),
  "creditos.autorizar": accion("creditos.autorizar", "Actualizar crédito", (
    estado, { clienteId, ...credito }: Omit<Credito, "responsable" | "fecha"> & { clienteId: number }, actor,
  ) => {
    const cliente = buscar(estado.clientes, clienteId, "el cliente");
    if (credito.estado === "habilitado") {
      exigir(positivo(credito.limite), "El límite de crédito debe ser mayor a 0.");
      exigir(enteroPositivo(credito.plazoDias), "El plazo debe ser de al menos 1 día.");
    }
    exigir(credito.condiciones.trim(), "Escribe las condiciones o el motivo.");
    cliente.creditos.push({ ...credito, responsable: actor.nombre, fecha: ahora() });
  }),

  "promociones.guardar": accion("promociones.gestionar", "Guardar promoción", (estado, datos: Promocion) => {
    exigir(datos.nombre.trim(), "Escribe el nombre de la promoción.");
    exigir(datos.productos.length, "Elige al menos un producto.");
    datos.productos.forEach(id => buscar(estado.productos, id, "uno de los productos"));
    exigir(positivo(datos.valor) && (datos.tipo === "monto" || datos.valor <= 100), "El descuento debe ser mayor a 0 y, si es porcentaje, no superar 100.");
    exigir(enteroPositivo(datos.cantidadMinima), "La cantidad mínima debe ser un número entero mayor a 0.");
    exigir(fechaValida(datos.inicio) && fechaValida(datos.fin) && datos.inicio <= datos.fin, "La fecha final no puede ser anterior a la inicial.");
    if (datos.id) Object.assign(buscar(estado.promociones, datos.id, "la promoción"), datos);
    else estado.promociones.push({ ...datos, id: siguienteId(estado, "promociones") });
  }),

  "pedidos.crear": accion("cliente", "Confirmar pedido", (estado, datos: DatosPedido, actor) => {
    exigirPropio(actor, datos.clienteId);
    const repetido = estado.pedidos.find(p => p.clave === datos.clave);
    if (repetido) return repetido.id;

    const cliente = buscar(estado.clientes, datos.clienteId, "tu cuenta");
    exigir(cliente.estado === "activo", "Tu cuenta está inactiva. Comunícate con Bajo Cero.");
    exigir(fechaValida(datos.fechaEntrega) && datos.fechaEntrega >= hoy(), "Elige una fecha de hoy en adelante.");
    exigir(datos.condicion === "contado" || creditoVigente(cliente), "Tu cuenta no tiene un crédito vigente.");
    const domicilio = datos.modalidad === "domicilio";
    const destino = domicilio ? cliente.direcciones.find(d => d.id === datos.direccionId && d.estado === "activo") : null;
    exigir(!domicilio || destino, "Elige una dirección de entrega.");
    if (destino) validarDireccion(destino);

    const cotizacion = cotizar(estado, datos.lineas, destino);
    exigir(cotizacion.total === datos.totalVisto, mensajeTotal);
    const id = siguienteId(estado, "pedidos");
    const venta = crearVenta(estado, {
      clave: datos.clave, clienteId: cliente.id, pedidoId: id, condicion: datos.condicion, numeroCuotas: 1,
      nombreComprobante: datos.nombreComprobante.trim() || cliente.nombre, nit: datos.nit.trim(),
    }, cotizacion, actor);
    const pedido: Pedido = {
      id, clave: datos.clave, clienteId: cliente.id, ventaId: venta.id, fecha: ahora(), modalidad: datos.modalidad,
      fechaEntrega: datos.fechaEntrega, destino: destino ? structuredClone(destino) : null, zona: cotizacion.zona,
      estado: "confirmado", historial: [], observaciones: datos.observaciones.trim(),
    };
    estado.pedidos.push(pedido);
    cambiarPedido(estado, pedido, "confirmado", actor);
    if (datos.comprobante && venta.total > 0) {
      registrarPago(estado, { ventaId: venta.id, importe: venta.total, medio: "qr", comprobante: datos.comprobante }, actor);
    }
    return id;
  }),
  "pedidos.cancelarPropio": accion("cliente", "Cancelar mi pedido", (estado, datos: { pedidoId: number; motivo: string }, actor) => {
    const pedido = buscar(estado.pedidos, datos.pedidoId, "el pedido");
    exigirPropio(actor, pedido.clienteId);
    exigir(pedidoCancelable(pedido), "Este pedido ya salió o terminó y no se puede cancelar.");
    anularPedido(estado, pedido, datos.motivo, actor);
  }),
  "pedidos.cancelar": accion("pedidos.gestionar", "Cancelar pedido", (estado, datos: { pedidoId: number; motivo: string }, actor) => {
    const pedido = buscar(estado.pedidos, datos.pedidoId, "el pedido");
    exigir(pedidoCancelable(pedido), "Este pedido ya salió o terminó. Si falló la entrega, resuélvelo en Reparto.");
    anularPedido(estado, pedido, datos.motivo, actor);
  }),
  "pedidos.avanzar": accion("pedidos.gestionar", "Avanzar pedido", (estado, datos: { pedidoId: number; desde: Pedido["estado"] }, actor) => {
    const pedido = buscar(estado.pedidos, datos.pedidoId, "el pedido");
    exigir(pedido.estado === datos.desde, "Otra persona ya actualizó este pedido. Revisa su estado.");
    const siguiente = siguienteEtapa(pedido);
    exigir(siguiente, "Este pedido no puede avanzar desde aquí.");
    cambiarPedido(estado, pedido, siguiente, actor);
  }),
  "pedidos.retirar": accion("pedidos.gestionar", "Entregar pedido en el local", (estado, datos: { pedidoId: number }, actor) => {
    const pedido = buscar(estado.pedidos, datos.pedidoId, "el pedido");
    exigir(pedido.estado === "listo_retiro", "El pedido todavía no está listo para retirar.");
    confirmarVenta(estado, buscar(estado.ventas, pedido.ventaId, "la venta"), actor);
    cambiarPedido(estado, pedido, "retirado", actor);
  }),
  "pedidos.reasignarLotes": accion("pedidos.gestionar", "Reasignar lotes vencidos", (estado, datos: { ventaId: number }) => {
    const venta = buscar(estado.ventas, datos.ventaId, "la venta");
    exigir(venta.estado === "pendiente", "Esta venta ya no tiene reservas.");
    exigir(venta.reservas.every(r => r.ubicacion.startsWith("D")), "Los productos están en un vehículo. Primero cierra el recorrido.");
    exigir(tieneLotesVencidos(estado, venta), "Esta venta no tiene lotes vencidos.");
    liberar(estado, venta.reservas);
    venta.reservas = venta.lineas.flatMap(l => reservar(estado, l.productoId, l.cantidad));
  }),

  "ventas.registrarLocal": accion("ventas.gestionar", "Registrar venta en el local", (estado, datos: DatosVentaLocal, actor) => {
    const repetida = estado.ventas.find(v => v.clave === datos.clave);
    if (repetida) return repetida.id;
    const cliente = datos.clienteId ? buscar(estado.clientes, datos.clienteId, "el cliente") : null;
    exigir(!cliente || cliente.estado === "activo", "La cuenta del cliente está inactiva.");
    exigir(datos.condicion === "contado" || cliente, "Elige un cliente para vender a crédito.");
    exigir(enteroPositivo(datos.numeroCuotas) && datos.numeroCuotas <= 24, "Las cuotas deben ser de 1 a 24.");
    const cotizacion = cotizar(estado, datos.lineas);
    exigir(cotizacion.total === datos.totalVisto, mensajeTotal);
    const venta = crearVenta(estado, {
      clave: datos.clave, clienteId: cliente?.id ?? null, pedidoId: null, condicion: datos.condicion,
      numeroCuotas: datos.condicion === "credito" ? datos.numeroCuotas : 1,
      nombreComprobante: datos.nombreComprobante.trim() || cliente?.nombre || "Cliente del local", nit: datos.nit.trim(),
    }, cotizacion, actor);
    if (datos.pago) registrarPago(estado, { ventaId: venta.id, ...datos.pago }, actor);
    // Un QR en revisión deja la venta pendiente, con sus productos reservados.
    if (!enRevision(estado, venta.id)) confirmarVenta(estado, venta, actor);
    return venta.id;
  }),
  "ventas.confirmar": accion("ventas.gestionar", "Confirmar venta", (estado, datos: { ventaId: number }, actor) => {
    const venta = buscar(estado.ventas, datos.ventaId, "la venta");
    exigir(!venta.pedidoId, "Esta venta se confirma al entregar o retirar su pedido.");
    confirmarVenta(estado, venta, actor);
  }),
  "ventas.cancelar": accion("ventas.gestionar", "Cancelar venta", (estado, datos: { ventaId: number; motivo: string }, actor) => {
    const venta = buscar(estado.ventas, datos.ventaId, "la venta");
    exigir(!venta.pedidoId, "Cancela esta venta desde su pedido.");
    exigir(datos.motivo.trim(), "Escribe el motivo de la cancelación.");
    cancelarVenta(estado, venta, actor);
  }),

  "pagos.registrar": accion("pagos.registrar", "Registrar pago", registrarPago),
  "pagos.registrarPropio": accion("cliente", "Enviar comprobante QR", registrarPago),
  "pagos.revisar": accion("pagos.revisar", "Revisar pago QR", (estado, datos: { pagoId: number; aprobar: boolean; motivo: string }, actor) => {
    const pago = buscar(estado.pagos, datos.pagoId, "el pago");
    exigir(pago.estado === "pendiente", "Este pago ya fue revisado.");
    const venta = buscar(estado.ventas, pago.ventaId, "la venta");
    if (datos.aprobar) {
      exigir(venta.estado === "cancelada" || pago.importe <= saldoDe(estado, venta), "El pago supera el saldo de la venta.");
      pago.estado = "confirmado";
      if (venta.estado === "cancelada") crearReembolso(estado, pago, venta, actor);
    } else {
      exigir(datos.motivo.trim(), "Escribe por qué rechazas el pago.");
      pago.estado = "rechazado";
      pago.motivoRechazo = datos.motivo.trim();
    }
    pago.revisor = actor.nombre;
    pago.fechaRevision = ahora();
  }),
  "reembolsos.completar": accion("reembolsos.gestionar", "Registrar reembolso", (
    estado, datos: { reembolsoId: number; importe: number; medio: MedioPago }, actor,
  ) => {
    const reembolso = buscar(estado.reembolsos, datos.reembolsoId, "el reembolso");
    exigir(reembolso.estado === "pendiente", "Este reembolso ya fue completado.");
    exigir(positivo(datos.importe) && redondear(datos.importe) === datos.importe, "Ingresa un importe mayor a 0, con dos decimales como máximo.");
    exigir(datos.importe <= reembolso.importe && datos.importe <= pagadoDe(estado, reembolso.ventaId), `No puedes devolver más de Bs ${reembolso.importe.toFixed(2)}.`);
    const resto = redondear(reembolso.importe - datos.importe);
    if (resto) estado.reembolsos.push({ ...reembolso, id: siguienteId(estado, "reembolsos"), importe: resto });
    Object.assign(reembolso, { importe: datos.importe, medio: datos.medio, estado: "completado", fecha: ahora(), responsable: actor.nombre });
  }),
  "comprobantes.enviar": accion("comprobantes.enviar", "Enviar comprobante", (
    estado, datos: { comprobanteId: number; canal: Cliente["canal"]; destino: string },
  ) => {
    const comprobante = buscar(estado.comprobantes, datos.comprobanteId, "el comprobante");
    const destino = datos.destino.trim();
    exigir(destino, "Escribe el correo o el número de WhatsApp.");
    const valido = datos.canal === "correo" ? correoValido(destino) : telefonoValido(destino);
    // El intento fallido también se guarda para poder reintentarlo.
    comprobante.envios.push({ fecha: ahora(), canal: datos.canal, destino, resultado: valido ? "simulado" : "fallido" });
    return valido;
  }),

  "prestamos.crear": accion("prestamos.gestionar", "Registrar préstamo", (
    estado, datos: { clienteId: number; tipoActivoId: number; cantidad: number; plazo: string }, actor,
  ) => {
    const cliente = buscar(estado.clientes, datos.clienteId, "el cliente");
    const tipo = buscar(estado.tiposActivo, datos.tipoActivoId, "el tipo de envase o equipo");
    exigir(cliente.estado === "activo" && tipo.estado === "activo", "El cliente y el envase o equipo deben estar activos.");
    exigir(enteroPositivo(datos.cantidad), "La cantidad debe ser un número entero mayor a 0.");
    exigir(!datos.plazo || (fechaValida(datos.plazo) && datos.plazo >= hoy()), "El plazo no puede ser anterior a hoy.");
    estado.prestamos.push({
      id: siguienteId(estado, "prestamos"), clienteId: cliente.id, tipoActivoId: tipo.id, cantidad: datos.cantidad,
      valorUnitario: tipo.valor, fecha: ahora(), plazo: datos.plazo || null, devoluciones: [], cargos: [], responsable: actor.nombre,
    });
  }),
  "prestamos.devolver": accion("prestamos.gestionar", "Registrar devolución", registrarDevolucion),
  "prestamos.cargar": accion("prestamos.gestionar", "Registrar cargo de reposición", (
    estado, datos: { prestamoId: number; cantidad: number; motivo: string }, actor,
  ) => {
    const prestamo = buscar(estado.prestamos, datos.prestamoId, "el préstamo");
    exigir(estadoPrestamo(prestamo) !== "cerrado", "Este préstamo ya está cerrado.");
    exigir(enteroPositivo(datos.cantidad) && datos.cantidad <= pendientePrestamo(prestamo), "La cantidad supera lo que falta devolver.");
    exigir(datos.motivo.trim(), "Explica la pérdida o falta de devolución.");
    prestamo.cargos.push({
      id: siguienteId(estado, "cargos"), fecha: ahora(), cantidad: datos.cantidad,
      importe: redondear(datos.cantidad * prestamo.valorUnitario), motivo: datos.motivo.trim(), responsable: actor.nombre, pagos: [],
    });
  }),
  "prestamos.cobrarCargo": accion("pagos.registrar", "Cobrar cargo de reposición", (
    estado, datos: { prestamoId: number; cargoId: number; importe: number; medio: MedioPago }, actor,
  ) => {
    const prestamo = buscar(estado.prestamos, datos.prestamoId, "el préstamo");
    const cargo = buscar(prestamo.cargos, datos.cargoId, "el cargo");
    const saldo = redondear(cargo.importe - sumar(cargo.pagos, p => p.importe));
    exigir(positivo(datos.importe) && redondear(datos.importe) === datos.importe && datos.importe <= saldo, `Ingresa un importe de hasta Bs ${saldo.toFixed(2)}.`);
    cargo.pagos.push({ fecha: ahora(), importe: datos.importe, medio: datos.medio, responsable: actor.nombre });
  }),
  "tiposActivo.guardar": accion("prestamos.gestionar", "Guardar tipo de envase o equipo", (
    estado, datos: { id: number; nombre: string; valor: number },
  ) => {
    exigir(datos.nombre.trim() && noNegativo(datos.valor) && datos.valor > 0, "Completa el nombre y un valor mayor a 0.");
    if (datos.id) Object.assign(buscar(estado.tiposActivo, datos.id, "el tipo"), datos);
    else estado.tiposActivo.push({ ...datos, id: siguienteId(estado, "tiposActivo"), estado: "activo" });
  }),
};

export function registrarDevolucion(estado: Estado, datos: { prestamoId: number; cantidad: number; condicion: string }, actor: Actor) {
  const prestamo = buscar(estado.prestamos, datos.prestamoId, "el préstamo");
  exigir(enteroPositivo(datos.cantidad) && datos.cantidad <= pendientePrestamo(prestamo), "La devolución supera lo que falta devolver.");
  exigir(datos.condicion.trim(), "Indica en qué estado se recibió.");
  prestamo.devoluciones.push({ fecha: ahora(), cantidad: datos.cantidad, condicion: datos.condicion, responsable: actor.nombre });
}

function guardarCliente(estado: Estado, datos: DatosCliente) {
  const limpio = { ...datos, nombre: datos.nombre.trim(), usuario: datos.usuario.trim().toLowerCase(), ci: datos.ci.trim(), nit: datos.nit.trim() };
  exigir(limpio.nombre, "Escribe el nombre o la razón social.");
  exigir(/^[a-z0-9._-]{4,60}$/.test(limpio.usuario), "El usuario debe tener al menos 4 letras, números, puntos o guiones.");
  exigir(limpio.tipo === "empresa" || /^[\dA-Za-z-]{5,20}$/.test(limpio.ci), "Ingresa un CI válido.");
  exigir(limpio.tipo === "particular" || /^\d{5,15}$/.test(limpio.nit), "Ingresa un NIT válido, solo con números.");
  exigir(telefonoValido(limpio.telefono), "Ingresa un teléfono válido.");
  exigir(!limpio.correo || correoValido(limpio.correo), "Ingresa un correo válido.");
  exigir(limpio.canal !== "correo" || limpio.correo, "Agrega un correo o elige WhatsApp para recibir avisos.");
  const otros = estado.clientes.filter(c => c.id !== limpio.id);
  exigir(!otros.some(c => c.usuario === limpio.usuario), "Ese usuario ya está registrado.");
  exigir(!limpio.ci || !otros.some(c => c.ci === limpio.ci), "Ese CI ya está registrado.");
  exigir(!limpio.nit || !otros.some(c => c.nit === limpio.nit), "Ese NIT ya está registrado.");
  if (limpio.id) Object.assign(buscar(estado.clientes, limpio.id, "el cliente"), limpio);
  else estado.clientes.push({ ...limpio, id: siguienteId(estado, "clientes"), direcciones: [], creditos: [] });
}

function validarDireccion(d: Direccion) {
  exigir(d.direccion.trim() && d.referencias.trim() && d.contacto.trim(), "Completa la dirección, las referencias y quién recibe.");
  exigir(telefonoValido(d.telefono), "Ingresa un teléfono de contacto válido.");
  exigir(Math.abs(d.lat) <= 90 && Math.abs(d.lng) <= 180 && (d.lat || d.lng), "Marca la ubicación en el mapa.");
}

function guardarDireccion(estado: Estado, { clienteId, ...datos }: Direccion & { clienteId: number }, actor: Actor) {
  exigirPropio(actor, clienteId);
  const cliente = buscar(estado.clientes, clienteId, "el cliente");
  validarDireccion(datos);
  if (datos.id) {
    Object.assign(buscar(cliente.direcciones, datos.id, "la dirección"), datos);
    return datos.id;
  }
  const id = siguienteId(estado, "direcciones");
  cliente.direcciones.push({ ...datos, id });
  return id;
}
