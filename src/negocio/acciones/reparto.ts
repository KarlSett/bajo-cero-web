import { alertasActivas } from "../alertas";
import { cambiarPedido, confirmarVenta, tieneLotesVencidos } from "../comercial";
import { consumirReserva, liberar, reservar, trasladarReserva, ubicacionVehiculo } from "../inventario";
import type { Actor, Asignacion, Entrega, Estado, MedioPago, Pedido, Punto, Recorrido, Repartidor, Vehiculo, Zona } from "../tipos";
import { ahora, buscar, distancia, exigir, fechaValida, hoy, noNegativo, positivo, redondear, siguienteId, sumar } from "../util";
import { accion } from "./base";
import { anularPedido, registrarDevolucion, registrarPago } from "./ventas";

/** Punto de salida de la demostración. Se debe reemplazar por la ubicación real de la planta. */
export const salidaDemo: Punto = { lat: -19.0353, lng: -65.2592 };

const recorridoAbierto = (r: Recorrido) => r.estado === "planificado" || r.estado === "en_ruta";
export const pesoPedido = (estado: Estado, pedido: Pedido) =>
  redondear(sumar(buscar(estado.ventas, pedido.ventaId, "la venta").lineas, l => l.cantidad * buscar(estado.productos, l.productoId, "el producto").pesoKg));
export const pedidosParaReparto = (estado: Estado) => {
  const ocupados = new Set(estado.recorridos.filter(recorridoAbierto).flatMap(r => r.pedidos));
  return estado.pedidos.filter(p => p.estado === "listo" && p.modalidad === "domicilio" && !ocupados.has(p.id));
};

/** Motivo por el que no se puede usar un vehículo, o un texto vacío si está disponible. */
export function impedimentoVehiculo(vehiculo: Vehiculo, fecha = hoy()) {
  if (vehiculo.estado !== "operativo") return "No está operativo";
  return vehiculo.soat < fecha ? "SOAT vencido" : "";
}

/** Propone ir siempre a la parada más cercana. El equipo puede cambiar el orden. */
export function proponerRuta(pedidos: Pedido[]) {
  const pendientes = pedidos.filter(p => p.destino);
  const orden: Pedido[] = [];
  let actual = salidaDemo;
  while (pendientes.length) {
    pendientes.sort((a, b) => distancia(actual, a.destino!) - distancia(actual, b.destino!));
    const siguiente = pendientes.shift()!;
    orden.push(siguiente);
    actual = siguiente.destino!;
  }
  return orden;
}

export function distanciaRuta(pedidos: Pedido[]) {
  const puntos = [salidaDemo, ...pedidos.flatMap(p => (p.destino ? [p.destino] : []))];
  return redondear(sumar(puntos.slice(1), punto => distancia(puntos[puntos.indexOf(punto) - 1], punto)));
}

function vehiculoDe(estado: Estado, recorrido: Recorrido) {
  const asignacion = buscar(estado.asignaciones, recorrido.asignacionId, "la asignación");
  return buscar(estado.vehiculos, asignacion.vehiculoId, "el vehículo");
}

function exigirCapacidad(estado: Estado, vehiculo: Vehiculo, pedidos: Pedido[]) {
  const peso = redondear(sumar(pedidos, p => pesoPedido(estado, p)));
  exigir(peso <= vehiculo.capacidad, `La carga pesa ${peso} kg y el vehículo admite ${vehiculo.capacidad} kg.`);
}

function cambiarEntrega(entrega: Entrega, nuevo: Entrega["estado"], actor: Actor, nota = "") {
  entrega.estado = nuevo;
  entrega.historial.push({ estado: nuevo, fecha: ahora(), responsable: actor.nombre, nota });
}

type DatosEntrega = {
  entregaId: number;
  cobro: { importe: number; medio: MedioPago; comprobante?: string } | null;
  devolucion: { prestamoId: number; cantidad: number; condicion: string } | null;
  incidencia: string;
};
type DatosCierre = {
  recorridoId: number;
  lineas: { pedidoId: number; loteId: number; origen: string; retornada: number; perdida: number }[];
  justificacion: string;
};

export const accionesReparto = {
  "zonas.guardar": accion("zonas.gestionar", "Guardar zona y tarifa", (estado, { costo, ...datos }: Zona & { costo: number }) => {
    exigir(datos.nombre.trim(), "Escribe el nombre de la zona.");
    exigir(datos.limites.length >= 3, "Marca al menos tres puntos en el mapa.");
    exigir(noNegativo(costo) && redondear(costo) === costo, "La tarifa debe ser 0 o mayor, con dos decimales como máximo.");
    const id = datos.id || siguienteId(estado, "zonas");
    if (datos.id) Object.assign(buscar(estado.zonas, id, "la zona"), datos);
    else estado.zonas.push({ ...datos, id });
    const actual = estado.tarifas.find(t => t.zonaId === id && !t.fin);
    if (actual?.costo === costo) return;
    // La tarifa anterior se cierra y los pedidos guardados conservan su costo.
    if (actual) actual.fin = ahora();
    estado.tarifas.push({ id: siguienteId(estado, "tarifas"), zonaId: id, costo, inicio: ahora(), fin: null });
  }),

  "vehiculos.guardar": accion("vehiculos.gestionar", "Guardar vehículo", (estado, datos: Vehiculo) => {
    const placa = datos.placa.trim().toUpperCase();
    exigir(placa && datos.marca.trim() && datos.modelo.trim(), "Completa la placa, la marca y el modelo.");
    exigir(positivo(datos.capacidad) && noNegativo(datos.kilometraje), "La capacidad debe ser mayor a 0 y el kilometraje no puede ser negativo.");
    exigir(fechaValida(datos.soat), "Ingresa la fecha de vencimiento del SOAT.");
    exigir(!estado.vehiculos.some(v => v.id !== datos.id && v.placa === placa), "Esa placa ya está registrada en otro vehículo.");
    if (datos.id) {
      const ocupado = estado.asignaciones.some(a => a.vehiculoId === datos.id && !a.fin);
      exigir(datos.estado === "operativo" || !ocupado, "Finaliza la asignación antes de cambiar el estado del vehículo.");
      Object.assign(buscar(estado.vehiculos, datos.id, "el vehículo"), datos, { placa });
    } else {
      estado.vehiculos.push({ ...datos, placa, id: siguienteId(estado, "vehiculos") });
    }
  }),
  "repartidores.guardar": accion("vehiculos.gestionar", "Guardar repartidor", (estado, datos: Repartidor) => {
    const empleado = estado.empleados.find(e => e.empleadoId === datos.empleadoId);
    exigir(empleado && (empleado.estado === "activo" || datos.estado === "inactivo"), "Elige un empleado activo.");
    exigir(datos.licencia.trim() && datos.telefono.trim(), "Completa la licencia y el teléfono.");
    exigir(!estado.repartidores.some(r => r.id !== datos.id && r.empleadoId === datos.empleadoId), "Ese empleado ya está registrado como repartidor.");
    const nombre = `${empleado.nombres} ${empleado.apellidos}`;
    if (datos.id) {
      const ocupado = estado.asignaciones.some(a => a.repartidorId === datos.id && !a.fin);
      exigir(datos.estado === "activo" || !ocupado, "Finaliza su asignación de vehículo antes de desactivarlo.");
      Object.assign(buscar(estado.repartidores, datos.id, "el repartidor"), datos, { nombre });
    } else {
      estado.repartidores.push({ ...datos, nombre, id: siguienteId(estado, "repartidores") });
    }
  }),
  "vehiculos.asignar": accion("vehiculos.gestionar", "Asignar vehículo", (estado, datos: Pick<Asignacion, "vehiculoId" | "repartidorId">) => {
    const vehiculo = buscar(estado.vehiculos, datos.vehiculoId, "el vehículo");
    const repartidor = buscar(estado.repartidores, datos.repartidorId, "el repartidor");
    const impedimento = impedimentoVehiculo(vehiculo);
    exigir(!impedimento, `No se puede asignar este vehículo: ${impedimento.toLowerCase()}.`);
    exigir(repartidor.estado === "activo", "El repartidor está inactivo.");
    const vigentes = estado.asignaciones.filter(a => !a.fin);
    exigir(!vigentes.some(a => a.vehiculoId === vehiculo.id), "Este vehículo ya tiene repartidor.");
    exigir(!vigentes.some(a => a.repartidorId === repartidor.id), "Este repartidor ya tiene vehículo.");
    estado.asignaciones.push({ ...datos, id: siguienteId(estado, "asignaciones"), inicio: ahora(), fin: null });
  }),
  "vehiculos.liberar": accion("vehiculos.gestionar", "Finalizar asignación", (estado, datos: { asignacionId: number }) => {
    const asignacion = buscar(estado.asignaciones, datos.asignacionId, "la asignación");
    exigir(!asignacion.fin, "Esta asignación ya terminó.");
    exigir(!estado.recorridos.some(r => r.asignacionId === asignacion.id && recorridoAbierto(r)), "Cierra o cancela el recorrido antes de finalizar la asignación.");
    asignacion.fin = ahora();
  }),

  "recorridos.crear": accion("reparto.planificar", "Planificar recorrido", (
    estado, datos: { asignacionId: number; fecha: string; pedidos: number[] }, actor,
  ) => {
    const asignacion = buscar(estado.asignaciones, datos.asignacionId, "la asignación");
    exigir(!asignacion.fin, "Esta asignación ya terminó.");
    exigir(fechaValida(datos.fecha) && datos.fecha >= hoy(), "Elige una fecha de hoy en adelante.");
    const vehiculo = buscar(estado.vehiculos, asignacion.vehiculoId, "el vehículo");
    const impedimento = impedimentoVehiculo(vehiculo, datos.fecha);
    exigir(!impedimento, `El vehículo no está disponible: ${impedimento.toLowerCase()}.`);
    exigir(!estado.recorridos.some(r => r.asignacionId === asignacion.id && recorridoAbierto(r)), "Este vehículo ya tiene un recorrido abierto.");
    const disponibles = pedidosParaReparto(estado);
    const pedidos = [...new Set(datos.pedidos)].map(id => buscar(disponibles, id, "un pedido listo para reparto"));
    exigir(pedidos.length, "Elige al menos un pedido.");
    exigirCapacidad(estado, vehiculo, pedidos);
    const ruta = proponerRuta(pedidos);
    estado.recorridos.push({
      id: siguienteId(estado, "recorridos"), asignacionId: asignacion.id, fecha: datos.fecha, estado: "planificado",
      pedidos: ruta.map(p => p.id), distanciaKm: distanciaRuta(ruta), carga: [], justificacion: "", cierre: null, responsable: actor.nombre,
    });
  }),
  "recorridos.ordenar": accion("reparto.planificar", "Cambiar orden del recorrido", (estado, datos: { recorridoId: number; pedidos: number[] }) => {
    const recorrido = buscar(estado.recorridos, datos.recorridoId, "el recorrido");
    exigir(recorrido.estado === "planificado", "Solo se puede cambiar el orden antes de salir.");
    const mismos = datos.pedidos.length === recorrido.pedidos.length && recorrido.pedidos.every(id => datos.pedidos.includes(id));
    exigir(mismos, "Los pedidos cambiaron. Actualiza el recorrido.");
    recorrido.pedidos = datos.pedidos;
    recorrido.distanciaKm = distanciaRuta(datos.pedidos.map(id => buscar(estado.pedidos, id, "el pedido")));
  }),
  "recorridos.cancelar": accion("reparto.planificar", "Cancelar recorrido", (estado, datos: { recorridoId: number; motivo: string }) => {
    const recorrido = buscar(estado.recorridos, datos.recorridoId, "el recorrido");
    exigir(recorrido.estado === "planificado", "Solo se puede cancelar un recorrido que todavía no salió.");
    exigir(datos.motivo.trim(), "Escribe el motivo.");
    recorrido.estado = "cancelado";
    recorrido.justificacion = datos.motivo.trim();
  }),
  "recorridos.despachar": accion("reparto.planificar", "Confirmar carga y salida", (estado, datos: { recorridoId: number }, actor) => {
    const recorrido = buscar(estado.recorridos, datos.recorridoId, "el recorrido");
    exigir(recorrido.estado === "planificado", "Este recorrido ya salió o fue cancelado.");
    exigir(recorrido.fecha <= hoy(), "Este recorrido está planificado para otra fecha.");
    const vehiculo = vehiculoDe(estado, recorrido);
    const impedimento = impedimentoVehiculo(vehiculo);
    exigir(!impedimento, `El vehículo no puede salir: ${impedimento.toLowerCase()}.`);
    const pedidos = recorrido.pedidos.map(id => buscar(estado.pedidos, id, "el pedido"));
    exigirCapacidad(estado, vehiculo, pedidos);
    for (const pedido of pedidos) {
      exigir(pedido.estado === "listo", `El pedido ${pedido.id} ya no está listo para salir.`);
      const venta = buscar(estado.ventas, pedido.ventaId, "la venta");
      exigir(!tieneLotesVencidos(estado, venta), `El pedido ${pedido.id} tiene un lote vencido. Reasigna sus lotes en Pedidos.`);
      for (const reserva of venta.reservas) recorrido.carga.push({ ...reserva, pedidoId: pedido.id, entregada: 0, retornada: 0, perdida: 0 });
      venta.reservas = venta.reservas.map(reserva => trasladarReserva(estado, reserva, ubicacionVehiculo(vehiculo.id), {
        tipo: "carga", motivo: "Carga al vehículo", responsable: actor.nombre, operacion: `Recorrido ${recorrido.id}`,
      }));
      const entrega: Entrega = {
        id: siguienteId(estado, "entregas"), pedidoId: pedido.id, recorridoId: recorrido.id, estado: "asignada", historial: [], resolucion: "",
      };
      cambiarEntrega(entrega, "asignada", actor);
      estado.entregas.push(entrega);
      cambiarPedido(estado, pedido, "despachado", actor);
    }
    recorrido.estado = "en_ruta";
  }),

  "entregas.avanzar": accion("reparto.entregar", "Actualizar entrega", (estado, datos: { entregaId: number }, actor) => {
    const entrega = buscar(estado.entregas, datos.entregaId, "la entrega");
    exigir(entrega.estado === "asignada" || entrega.estado === "en_camino", "Esta entrega no puede avanzar desde aquí.");
    cambiarEntrega(entrega, entrega.estado === "asignada" ? "en_camino" : "en_atencion", actor);
  }),
  "entregas.confirmar": accion("reparto.entregar", "Confirmar entrega", (estado, datos: DatosEntrega, actor) => {
    const entrega = buscar(estado.entregas, datos.entregaId, "la entrega");
    exigir(entrega.estado === "en_atencion", "Primero marca que llegaste y estás atendiendo al cliente.");
    const pedido = buscar(estado.pedidos, entrega.pedidoId, "el pedido");
    const venta = buscar(estado.ventas, pedido.ventaId, "la venta");
    if (datos.cobro) {
      exigir(actor.permisos.includes("pagos.registrar"), "No tienes permiso para registrar cobros.");
      registrarPago(estado, { ventaId: venta.id, ...datos.cobro }, actor);
    }
    if (datos.devolucion) {
      const prestamo = buscar(estado.prestamos, datos.devolucion.prestamoId, "el préstamo");
      exigir(prestamo.clienteId === pedido.clienteId, "Ese préstamo pertenece a otro cliente.");
      registrarDevolucion(estado, datos.devolucion, actor);
    }
    confirmarVenta(estado, venta, actor);
    for (const carga of cargaDe(estado, entrega)) carga.entregada = carga.cantidad;
    cambiarEntrega(entrega, "entregada", actor, datos.incidencia.trim());
    cambiarPedido(estado, pedido, "entregado", actor);
  }),
  "entregas.fallar": accion("reparto.entregar", "Registrar entrega fallida", (estado, datos: { entregaId: number; motivo: string }, actor) => {
    const entrega = buscar(estado.entregas, datos.entregaId, "la entrega");
    exigir(entrega.estado === "en_camino" || entrega.estado === "en_atencion", "La entrega debe estar en camino o en atención.");
    exigir(datos.motivo.trim(), "Explica por qué no se pudo entregar.");
    cambiarEntrega(entrega, "fallida", actor, datos.motivo.trim());
    cambiarPedido(estado, buscar(estado.pedidos, entrega.pedidoId, "el pedido"), "entrega_fallida", actor);
  }),
  "recorridos.cerrar": accion("reparto.planificar", "Cerrar recorrido", (estado, datos: DatosCierre, actor) => {
    const recorrido = buscar(estado.recorridos, datos.recorridoId, "el recorrido");
    exigir(recorrido.estado === "en_ruta", "Este recorrido no está en ruta.");
    const entregas = estado.entregas.filter(e => e.recorridoId === recorrido.id);
    exigir(entregas.every(e => e.estado === "entregada" || e.estado === "fallida"), "Todavía hay entregas sin terminar.");
    const ubicacion = ubicacionVehiculo(vehiculoDe(estado, recorrido).id);
    const retornos: (() => void)[] = [];
    for (const carga of recorrido.carga.filter(c => !c.entregada)) {
      const linea = datos.lineas.find(l => l.pedidoId === carga.pedidoId && l.loteId === carga.loteId && l.origen === carga.ubicacion);
      exigir(linea && [linea.retornada, linea.perdida].every(v => Number.isSafeInteger(v) && v >= 0), "Completa las cantidades que volvieron y se perdieron.");
      exigir(linea.retornada + linea.perdida === carga.cantidad, `En el pedido ${carga.pedidoId}, lo devuelto y lo perdido deben sumar ${carga.cantidad}.`);
      exigir(!linea.perdida || datos.justificacion.trim(), "Explica los productos perdidos o faltantes.");
      const pedido = buscar(estado.pedidos, carga.pedidoId, "el pedido");
      const venta = buscar(estado.ventas, pedido.ventaId, "la venta");
      const enVehiculo = { productoId: carga.productoId, loteId: carga.loteId, ubicacion };
      const contexto = { responsable: actor.nombre, operacion: `Recorrido ${recorrido.id}` };
      venta.reservas = venta.reservas.filter(r => r.loteId !== carga.loteId || r.ubicacion !== ubicacion);
      if (linea.perdida) consumirReserva(estado, { ...enVehiculo, cantidad: linea.perdida }, { ...contexto, tipo: "perdida", motivo: datos.justificacion.trim() });
      if (linea.retornada) {
        carga.retornada = linea.retornada;
        retornos.push(() => venta.reservas.push(trasladarReserva(
          estado, { ...enVehiculo, cantidad: linea.retornada }, carga.ubicacion,
          { ...contexto, tipo: "retorno", motivo: "Retorno de productos no entregados" },
        )));
      }
      carga.perdida = linea.perdida;
    }
    // Los retornos se registran al final para no confundir lotes que salieron de varios depósitos.
    retornos.forEach(registrar => registrar());
    recorrido.estado = "cerrado";
    recorrido.cierre = ahora();
    recorrido.justificacion = datos.justificacion.trim();
  }),
  "entregas.resolver": accion("reparto.planificar", "Resolver entrega fallida", (
    estado, datos: { entregaId: number; decision: "reprogramar" | "pendiente" | "cancelar"; fecha: string; motivo: string }, actor,
  ) => {
    const entrega = buscar(estado.entregas, datos.entregaId, "la entrega");
    exigir(entrega.estado === "fallida" && !entrega.resolucion, "Esta entrega no está pendiente de resolver.");
    exigir(buscar(estado.recorridos, entrega.recorridoId, "el recorrido").estado === "cerrado", "Primero cierra el recorrido para registrar los productos que volvieron.");
    exigir(datos.motivo.trim(), "Explica la decisión.");
    const pedido = buscar(estado.pedidos, entrega.pedidoId, "el pedido");
    if (datos.decision === "cancelar") {
      anularPedido(estado, pedido, datos.motivo, actor);
    } else {
      const venta = buscar(estado.ventas, pedido.ventaId, "la venta");
      liberar(estado, venta.reservas);
      venta.reservas = venta.lineas.flatMap(l => reservar(estado, l.productoId, l.cantidad));
      if (datos.decision === "reprogramar") {
        exigir(fechaValida(datos.fecha) && datos.fecha >= hoy(), "Elige una fecha de hoy en adelante.");
        pedido.fechaEntrega = datos.fecha;
      }
      const nota = datos.decision === "reprogramar" ? `Reprogramado para el ${datos.fecha}` : "Volvió a los pedidos pendientes";
      cambiarPedido(estado, pedido, "listo", actor, nota);
    }
    entrega.resolucion = `${datos.decision}: ${datos.motivo.trim()}`;
  }),

  "alertas.atender": accion("alertas.atender", "Atender alerta", (estado, datos: { clave: string; observacion: string }, actor) => {
    exigir(alertasActivas(estado).some(a => a.clave === datos.clave), "Esta alerta ya no está activa.");
    exigir(datos.observacion.trim(), "Escribe qué se hizo o qué se hará.");
    estado.atenciones.push({ clave: datos.clave, fecha: ahora(), responsable: actor.nombre, observacion: datos.observacion.trim() });
  }),
};

const cargaDe = (estado: Estado, entrega: Entrega) =>
  buscar(estado.recorridos, entrega.recorridoId, "el recorrido").carga.filter(c => c.pedidoId === entrega.pedidoId);
