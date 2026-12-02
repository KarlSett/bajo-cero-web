/* eslint-disable @typescript-eslint/no-require-imports -- El cargador de pruebas usa CommonJS. */
/* Pruebas de las reglas de negocio con datos ficticios. No usan red ni navegador. */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const ts = require("typescript");

const raiz = path.resolve(__dirname, "..", "src");
require.extensions[".ts"] = (modulo, archivo) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(archivo, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  modulo._compile(outputText.replaceAll('require("@/', `require("${raiz.replaceAll("\\", "/")}/`), archivo);
};
const cargar = nombre => require(path.join(raiz, "negocio", `${nombre}.ts`));
const { aplicar } = cargar("motor");
const { crearSemilla } = cargar("semilla");
const { todosLosPermisos, permisosPorRol } = cargar("permisos");
const { disponible, existenciaInsumo } = cargar("inventario");
const { aplicarPromociones, cobertura, cotizar, saldoDe, estadoPago, pendientePrestamo } = cargar("comercial");
const { alertasActivas } = cargar("alertas");
const { reportes, generarReporte } = cargar("reportes");
const { hoy, sumarDias, sumarMeses, dia } = cargar("util");

const admin = { tipo: "empleado", id: 1, nombre: "Administrador de prueba", permisos: todosLosPermisos };
const valeria = { tipo: "cliente", id: 1, nombre: "Valeria", permisos: [] };
const empresa = { tipo: "cliente", id: 2, nombre: "Empresa", permisos: [] };
const imagen = "data:image/png;base64,AAAA";
let clave = 0;

/** Mantiene el estado de cada prueba y reemplaza el anterior solo si la acción termina bien. */
function crearEscenario() {
  const escenario = { estado: crearSemilla() };
  escenario.hacer = (nombre, datos, actor = admin) => {
    const { estado, resultado } = aplicar(escenario.estado, nombre, datos, actor);
    escenario.estado = estado;
    return resultado;
  };
  escenario.rechazar = (patron, nombre, datos, actor = admin) => {
    const antes = JSON.stringify(escenario.estado);
    assert.throws(() => aplicar(escenario.estado, nombre, datos, actor), patron);
    assert.equal(JSON.stringify(escenario.estado), antes, "Una acción rechazada no debe cambiar los datos");
  };
  escenario.pedir = (cambios = {}, actor = valeria) => {
    const lineas = cambios.lineas ?? [{ productoId: "hielo-15", cantidad: 4 }];
    const cliente = escenario.estado.clientes.find(c => c.id === actor.id);
    const modalidad = cambios.modalidad ?? "domicilio";
    const destino = modalidad === "domicilio" ? cliente.direcciones[0] : null;
    return escenario.hacer("pedidos.crear", {
      clave: `pedido-${++clave}`, clienteId: actor.id, lineas, modalidad, direccionId: destino?.id ?? null, fechaEntrega: hoy(),
      condicion: "contado", comprobante: "", totalVisto: cotizar(escenario.estado, lineas, destino).total,
      nombreComprobante: "", nit: "", observaciones: "", ...cambios,
    }, actor);
  };
  escenario.avanzar = pedidoId => {
    for (const desde of ["confirmado", "en_preparacion"]) escenario.hacer("pedidos.avanzar", { pedidoId, desde });
  };
  escenario.vender = (cambios = {}) => {
    const lineas = cambios.lineas ?? [{ productoId: "hielo-15", cantidad: 2 }];
    const { total } = cotizar(escenario.estado, lineas);
    return escenario.hacer("ventas.registrarLocal", {
      clave: `venta-${++clave}`, clienteId: null, lineas, condicion: "contado", numeroCuotas: 1,
      pago: { importe: total, medio: "efectivo" }, totalVisto: total, nombreComprobante: "", nit: "", ...cambios,
    });
  };
  escenario.venta = id => escenario.estado.ventas.find(v => v.id === id);
  escenario.pedido = id => escenario.estado.pedidos.find(p => p.id === id);
  escenario.fisica = producto => escenario.estado.existencias
    .filter(x => escenario.estado.lotes.find(l => l.id === x.loteId).productoId === producto)
    .reduce((suma, x) => suma + x.fisica, 0);
  return escenario;
}

const pruebas = {
  "Las fechas usan el día de Bolivia y los meses no se saltan": () => {
    assert.equal(dia("2026-12-02T02:00:00Z"), "2026-12-01");
    assert.equal(sumarMeses("2027-01-31", 1), "2027-02-28");
    assert.equal(sumarDias("2026-12-31", 1), "2027-01-01");
  },
  "Cada acción exige su permiso y el cliente solo usa su cuenta": () => {
    const e = crearEscenario();
    const vendedor = { ...admin, permisos: permisosPorRol.vendedor };
    e.rechazar(/permiso/, "inventario.ajustar", {}, vendedor);
    e.rechazar(/permiso/, "pedidos.cancelar", { pedidoId: 1, motivo: "x" }, valeria);
    const id = e.pedir();
    e.rechazar(/otra cuenta/, "pedidos.cancelarPropio", { pedidoId: id, motivo: "x" }, empresa);
    e.rechazar(/otra cuenta/, "pagos.registrarPropio", { ventaId: e.pedido(id).ventaId, importe: 1, medio: "qr", comprobante: imagen }, empresa);
    const [cliente] = e.estado.clientes;
    e.hacer("clientes.actualizarPropio", { ...cliente, nombre: "Valeria C.", ci: "OTRO-1", estado: "inactivo" }, valeria);
    assert.equal(e.estado.clientes[0].nombre, "Valeria C.");
    assert.equal(e.estado.clientes[0].ci, cliente.ci);
    assert.equal(e.estado.clientes[0].estado, "activo");
  },
  "La venta en el local descuenta una sola vez y genera un comprobante": () => {
    const e = crearEscenario();
    const datos = { clave: "misma-venta" };
    const id = e.vender(datos);
    assert.equal(e.vender(datos), id);
    assert.equal(e.fisica("hielo-15"), 58);
    assert.equal(e.estado.comprobantes.length, 1);
    assert.equal(estadoPago(e.estado, e.venta(id)), "pagado");
    e.rechazar(/ya fue confirmada/, "ventas.confirmar", { ventaId: id });
  },
  "Una venta al contado con pago parcial no se entrega": () => {
    const e = crearEscenario();
    const lineas = [{ productoId: "hielo-15", cantidad: 2 }];
    e.rechazar(/Falta pagar/, "ventas.registrarLocal", {
      clave: "parcial", clienteId: null, lineas, condicion: "contado", numeroCuotas: 1, pago: { importe: 1, medio: "efectivo" },
      totalVisto: cotizar(e.estado, lineas).total, nombreComprobante: "", nit: "",
    });
  },
  "Las cuotas suman la deuda exacta y respetan el crédito": () => {
    const e = crearEscenario();
    const credito = { clienteId: 2, condicion: "credito", pago: null, lineas: [{ productoId: "botellon-20-nuevo", cantidad: 1 }] };
    assert.throws(() => e.vender({ ...credito, numeroCuotas: 3 }), /plazo autorizado/);
    e.hacer("creditos.autorizar", { clienteId: 2, estado: "habilitado", limite: 100, plazoDias: 120, condiciones: "Prueba" });
    const id = e.vender({ ...credito, numeroCuotas: 3 });
    const importes = e.venta(id).cuotas.map(c => c.importe);
    assert.deepEqual(importes, [26.66, 26.66, 26.68]);
    assert.equal(saldoDe(e.estado, e.venta(id)), 80);
    assert.throws(() => e.vender({ ...credito, numeroCuotas: 1 }), /límite autorizado/);
    assert.throws(() => e.vender({ ...credito, clienteId: 1 }), /crédito vigente/);
  },
  "Un QR queda en revisión y no reduce el saldo hasta confirmarlo": () => {
    const e = crearEscenario();
    const total = cotizar(e.estado, [{ productoId: "hielo-15", cantidad: 2 }]).total;
    const id = e.vender({ pago: { importe: total, medio: "qr", comprobante: imagen } });
    assert.equal(e.venta(id).estado, "pendiente");
    assert.equal(saldoDe(e.estado, e.venta(id)), total);
    e.rechazar(/supera lo que falta/, "pagos.registrar", { ventaId: id, importe: 1, medio: "efectivo" });
    const pagoId = e.estado.pagos[0].id;
    e.rechazar(/por qué/, "pagos.revisar", { pagoId, aprobar: false, motivo: "" });
    e.hacer("pagos.revisar", { pagoId, aprobar: true, motivo: "" });
    e.hacer("ventas.confirmar", { ventaId: id });
    assert.equal(estadoPago(e.estado, e.venta(id)), "pagado");
    assert.ok(e.estado.auditoria.every(a => !a.despues.includes("base64")));
  },
  "El pedido reserva, crea una sola venta y no se repite": () => {
    const e = crearEscenario();
    const antes = disponible(e.estado, "hielo-15");
    const id = e.pedir({ clave: "mismo-pedido" });
    assert.equal(e.pedir({ clave: "mismo-pedido" }), id);
    assert.equal(e.estado.ventas.length, 1);
    assert.equal(disponible(e.estado, "hielo-15"), antes - 4);
    assert.equal(e.fisica("hielo-15"), 60);
    assert.throws(() => e.pedir({ lineas: [{ productoId: "hielo-15", cantidad: 57 }] }), /Solo hay 56/);
    assert.throws(() => e.pedir({ totalVisto: 0.5 }), /nuevo total/);
    e.hacer("productos.guardar", { ...e.estado.productos.find(p => p.id === "hielo-15"), precio: 99 });
    assert.equal(e.estado.ventas[0].lineas[0].precio, 3.5);
  },
  "La cobertura valida la zona y la tarifa nueva no cambia pedidos anteriores": () => {
    const e = crearEscenario();
    assert.equal(cobertura(e.estado, { lat: -17.78, lng: -63.18 }), null);
    assert.throws(() => cotizar(e.estado, [{ productoId: "hielo-15", cantidad: 1 }], { lat: -17.78, lng: -63.18 }), /fuera de nuestra zona/);
    const id = e.pedir();
    e.hacer("zonas.guardar", { ...e.estado.zonas[0], costo: 20 });
    assert.equal(e.venta(e.pedido(id).ventaId).envio, 8);
    assert.equal(e.estado.tarifas.filter(t => t.zonaId === 1 && !t.fin).length, 1);
    assert.equal(cotizar(e.estado, [{ productoId: "hielo-15", cantidad: 1 }], e.estado.clientes[0].direcciones[0]).envio, 20);
  },
  "Las promociones combinan solo lo permitido y nunca dejan negativos": () => {
    const e = crearEscenario();
    const base = { descripcion: "", cantidadMinima: 1, inicio: hoy(), fin: hoy(), estado: "activo", productos: ["a"] };
    const linea = { productoId: "a", cantidad: 1, nombre: "A", presentacion: "", precio: 10, descuento: 0, costo: 0 };
    const promo = (id, valor, combinable, tipo = "monto") => ({ ...base, id, nombre: `P${id}`, tipo, valor, combinable });
    const total = promos => aplicarPromociones(promos, [linea]).reduce((s, d) => s + d.aplicada.descuento, 0);
    assert.equal(total([promo(1, 2, true), promo(2, 3, true), promo(3, 4, false)]), 5);
    assert.equal(total([promo(1, 2, true), promo(3, 6, false)]), 6);
    assert.equal(total([promo(1, 7, true), promo(2, 6, true)]), 7);
    assert.equal(total([promo(1, 11, true)]), 0);
    const cotizacion = cotizar(e.estado, [{ productoId: "pulpa-tumbo", cantidad: 3 }]);
    assert.equal(cotizacion.descuento, 2.4);
  },
  "Cancelar libera las reservas y permite reembolsos parciales": () => {
    const e = crearEscenario();
    const id = e.pedir();
    const { ventaId } = e.pedido(id);
    const { total } = e.venta(ventaId);
    e.hacer("pagos.registrar", { ventaId, importe: total, medio: "efectivo" });
    e.hacer("pedidos.cancelarPropio", { pedidoId: id, motivo: "Cambio de planes" }, valeria);
    assert.equal(disponible(e.estado, "hielo-15"), 60);
    const [reembolso] = e.estado.reembolsos;
    assert.equal(reembolso.importe, total);
    e.rechazar(/No puedes devolver/, "reembolsos.completar", { reembolsoId: reembolso.id, importe: total + 1, medio: "efectivo" });
    e.hacer("reembolsos.completar", { reembolsoId: reembolso.id, importe: 5, medio: "efectivo" });
    assert.deepEqual(e.estado.reembolsos.map(r => [r.estado, r.importe]), [["completado", 5], ["pendiente", total - 5]]);
  },
  "Un QR confirmado después de cancelar queda por reembolsar": () => {
    const e = crearEscenario();
    const id = e.pedir({ comprobante: imagen });
    e.hacer("pedidos.cancelar", { pedidoId: id, motivo: "Prueba" });
    assert.equal(e.estado.reembolsos.length, 0);
    e.hacer("pagos.revisar", { pagoId: e.estado.pagos[0].id, aprobar: true, motivo: "" });
    assert.equal(e.estado.reembolsos[0].estado, "pendiente");
  },
  "El retiro exige preparación y pago": () => {
    const e = crearEscenario();
    const id = e.pedir({ modalidad: "retiro" });
    e.rechazar(/todavía no está listo/, "pedidos.retirar", { pedidoId: id });
    e.avanzar(id);
    e.rechazar(/Falta pagar/, "pedidos.retirar", { pedidoId: id });
    const { ventaId } = e.pedido(id);
    e.hacer("pagos.registrar", { ventaId, importe: e.venta(ventaId).total, medio: "tarjeta" });
    e.hacer("pedidos.retirar", { pedidoId: id });
    assert.equal(e.pedido(id).estado, "retirado");
    assert.equal(e.estado.ventas.length, 1);
    assert.equal(e.fisica("hielo-15"), 56);
  },
  "Se vende primero el lote que vence antes y se excluyen los vencidos": () => {
    const e = crearEscenario();
    e.hacer("inventario.ingresar", {
      productoId: "hielo-15", depositoId: 2, cantidad: 5, costo: 2, elaboracion: hoy(), vencimiento: sumarDias(hoy(), 5), motivo: "Prueba",
    });
    const nuevo = e.estado.lotes.at(-1);
    const id = e.pedir();
    const venta = e.venta(e.pedido(id).ventaId);
    assert.equal(venta.reservas[0].loteId, nuevo.id);
    e.estado.lotes.find(l => l.id === nuevo.id).vencimiento = sumarDias(hoy(), -1);
    assert.equal(disponible(e.estado, "hielo-15"), 60);
    assert.ok(alertasActivas(e.estado).some(a => a.clave === `reserva-${venta.id}`));
    e.hacer("pedidos.reasignarLotes", { ventaId: venta.id });
    assert.notEqual(e.venta(venta.id).reservas[0].loteId, nuevo.id);
  },
  "Los ajustes exigen motivo, respetan reservas y permiten llegar a 0": () => {
    const e = crearEscenario();
    const lote = e.estado.lotes.find(l => l.productoId === "hielo-15");
    const datos = { loteId: lote.id, ubicacion: "D2", fisica: 0, noApta: 0, motivo: "Conteo" };
    e.rechazar(/motivo/, "inventario.ajustar", { ...datos, motivo: " " });
    e.rechazar(/desde 0/, "inventario.ajustar", { ...datos, fisica: -1 });
    const id = e.pedir();
    e.rechazar(/reservadas/, "inventario.ajustar", datos);
    e.hacer("pedidos.cancelar", { pedidoId: id, motivo: "Prueba" });
    e.hacer("inventario.ajustar", datos);
    assert.equal(e.estado.ajustes[0].anterior, 60);
    assert.equal(e.estado.ajustes[0].resultante, 0);
  },
  "La compra parcial suma stock una sola vez y calcula el costo promedio": () => {
    const e = crearEscenario();
    const recepcion = { compraId: 1, clave: "r1", depositoId: 2, lineas: [{ insumoId: 4, cantidad: 60 }] };
    e.hacer("compras.recibir", recepcion);
    e.hacer("compras.recibir", recepcion);
    assert.equal(existenciaInsumo(e.estado, 4), 100);
    assert.equal(e.estado.insumos[3].costoPromedio, 0.388);
    assert.equal(e.estado.compras[0].estado, "parcial");
    e.rechazar(/supera lo que falta/, "compras.recibir", { ...recepcion, clave: "r2", lineas: [{ insumoId: 4, cantidad: 141 }] });
    e.rechazar(/todavía no fue recibida/, "compras.cancelar", { compraId: 1, motivo: "x" });
    e.hacer("compras.recibir", { ...recepcion, clave: "r3", lineas: [{ insumoId: 4, cantidad: 140 }] });
    assert.equal(e.estado.compras[0].estado, "recibida");
  },
  "Editar un insumo conserva su stock y su costo": () => {
    const e = crearEscenario();
    e.hacer("insumos.guardar", { ...e.estado.insumos[0], nombre: "Botella nueva" });
    assert.equal(existenciaInsumo(e.estado, 1), 600);
    assert.equal(e.estado.insumos[0].costoPromedio, 0.6);
  },
  "Producción valida, consume, crea un lote y no se completa dos veces": () => {
    const e = crearEscenario();
    const orden = cantidad => e.hacer("produccion.crear", { productoId: "botella-600-normal", cantidad, planificada: hoy(), observaciones: "" });
    orden(1000);
    const faltantes = e.hacer("produccion.iniciar", { ordenId: 1 });
    assert.equal(faltantes.length, 3);
    assert.ok(alertasActivas(e.estado).some(a => a.clave === "faltante-1"));
    assert.equal(existenciaInsumo(e.estado, 1), 600);
    e.hacer("produccion.cancelar", { ordenId: 1, motivo: "Muy grande" });
    orden(10);
    e.hacer("produccion.iniciar", { ordenId: 2 });
    e.rechazar(/planificada/, "produccion.iniciar", { ordenId: 2 });
    assert.equal(existenciaInsumo(e.estado, 1), 540);
    const resultado = { ordenId: 2, aprobadas: 8, rechazadas: 2, motivoPerdida: "Rotura", elaboracion: hoy(), vencimiento: "", depositoId: 1 };
    e.rechazar(/vencimiento/, "produccion.completar", resultado);
    resultado.vencimiento = sumarDias(hoy(), 60);
    e.hacer("produccion.completar", resultado);
    e.rechazar(/en proceso/, "produccion.completar", resultado);
    assert.equal(e.estado.ordenes[1].costoTotal, 51);
    assert.equal(e.estado.ordenes[1].costoUnitario, 6.375);
    assert.equal(e.fisica("botella-600-normal"), 68);
    orden(5);
    e.hacer("produccion.iniciar", { ordenId: 3 });
    e.hacer("produccion.cancelar", { ordenId: 3, motivo: "Prueba" });
    assert.equal(existenciaInsumo(e.estado, 1), 540);
    orden(5);
    e.hacer("produccion.iniciar", { ordenId: 4 });
    e.hacer("produccion.completar", { ...resultado, ordenId: 4, aprobadas: 0, rechazadas: 5 });
    assert.equal(e.estado.ordenes[3].costoUnitario, null);
  },
  "El préstamo usa el ID del cliente y controla devoluciones y cargos": () => {
    const e = crearEscenario();
    e.rechazar(/supera lo que falta/, "prestamos.devolver", { prestamoId: 1, cantidad: 5, condicion: "Bueno" });
    e.hacer("prestamos.devolver", { prestamoId: 1, cantidad: 1, condicion: "Bueno" });
    e.hacer("prestamos.cargar", { prestamoId: 1, cantidad: 3, motivo: "Pérdida" });
    assert.equal(pendientePrestamo(e.estado.prestamos[0]), 0);
    assert.equal(e.estado.prestamos[0].cargos[0].importe, 180);
    e.rechazar(/cerrado/, "prestamos.cargar", { prestamoId: 1, cantidad: 1, motivo: "Repetido" });
    e.rechazar(/hasta Bs 180/, "prestamos.cobrarCargo", { prestamoId: 1, cargoId: 1, importe: 181, medio: "efectivo" });
  },
  "La placa no se repite, el SOAT se valida y cada repartidor tiene un vehículo": () => {
    const e = crearEscenario();
    const [primero, segundo] = e.estado.vehiculos;
    e.rechazar(/ya está registrada/, "vehiculos.guardar", { ...segundo, placa: "demo-01" });
    e.rechazar(/ya tiene vehículo/, "vehiculos.asignar", { vehiculoId: 2, repartidorId: 1 });
    e.hacer("vehiculos.guardar", { ...segundo, soat: sumarDias(hoy(), -1) });
    e.hacer("vehiculos.liberar", { asignacionId: 1 });
    e.rechazar(/soat vencido/, "vehiculos.asignar", { vehiculoId: 2, repartidorId: 1 });
    assert.equal(e.estado.vehiculos[1].kilometraje, 82500.5);
    assert.equal(e.estado.vehiculos[0].placa, primero.placa);
  },
  "El reparto controla peso, traslado, estados, cobro y entrega": () => {
    const e = crearEscenario();
    const pesado = e.pedir({ lineas: [{ productoId: "botellon-20-recarga", cantidad: 45 }] });
    e.avanzar(pesado);
    const plan = { asignacionId: 1, fecha: hoy() };
    e.rechazar(/admite 900/, "recorridos.crear", { ...plan, pedidos: [pesado] });
    const id = e.pedir();
    e.rechazar(/listo para reparto/, "recorridos.crear", { ...plan, pedidos: [id] });
    e.avanzar(id);
    e.hacer("recorridos.crear", { ...plan, pedidos: [id] });
    e.hacer("recorridos.despachar", { recorridoId: 1 });
    assert.equal(e.fisica("hielo-15"), 60);
    assert.equal(e.estado.existencias.find(x => x.ubicacion === "V1").reservada, 4);
    e.rechazar(/no se puede cancelar/, "pedidos.cancelarPropio", { pedidoId: id, motivo: "x" }, valeria);
    const entrega = { entregaId: 1, cobro: null, devolucion: null, incidencia: "" };
    e.rechazar(/Primero marca/, "entregas.confirmar", entrega);
    e.hacer("entregas.avanzar", { entregaId: 1 });
    e.hacer("entregas.avanzar", { entregaId: 1 });
    e.rechazar(/Falta pagar/, "entregas.confirmar", entrega);
    const importe = e.venta(e.pedido(id).ventaId).total;
    e.hacer("entregas.confirmar", { ...entrega, cobro: { importe, medio: "efectivo" } });
    assert.equal(e.pedido(id).estado, "entregado");
    assert.equal(e.fisica("hielo-15"), 56);
    e.hacer("recorridos.cerrar", { recorridoId: 1, lineas: [], justificacion: "" });
    assert.equal(e.estado.recorridos[0].estado, "cerrado");
  },
  "Una entrega fallida vuelve, justifica pérdidas y se reprograma": () => {
    const e = crearEscenario();
    const id = e.pedir();
    e.avanzar(id);
    e.hacer("recorridos.crear", { asignacionId: 1, fecha: hoy(), pedidos: [id] });
    e.hacer("recorridos.despachar", { recorridoId: 1 });
    const cierre = { recorridoId: 1, lineas: [], justificacion: "" };
    e.rechazar(/sin terminar/, "recorridos.cerrar", cierre);
    e.hacer("entregas.avanzar", { entregaId: 1 });
    e.hacer("entregas.fallar", { entregaId: 1, motivo: "No había nadie" });
    const decision = { entregaId: 1, decision: "reprogramar", fecha: sumarDias(hoy(), 1), motivo: "Coordinado" };
    e.rechazar(/Primero cierra/, "entregas.resolver", decision);
    const [carga] = e.estado.recorridos[0].carga;
    const linea = { pedidoId: id, loteId: carga.loteId, origen: carga.ubicacion };
    e.rechazar(/deben sumar 4/, "recorridos.cerrar", { ...cierre, lineas: [{ ...linea, retornada: 3, perdida: 0 }] });
    e.rechazar(/Explica/, "recorridos.cerrar", { ...cierre, lineas: [{ ...linea, retornada: 3, perdida: 1 }] });
    e.hacer("recorridos.cerrar", { ...cierre, lineas: [{ ...linea, retornada: 3, perdida: 1 }], justificacion: "Bolsa rota" });
    assert.equal(e.fisica("hielo-15"), 59);
    e.hacer("entregas.resolver", decision);
    assert.equal(e.pedido(id).estado, "listo");
    assert.equal(e.venta(e.pedido(id).ventaId).reservas.reduce((s, r) => s + r.cantidad, 0), 4);
    assert.equal(disponible(e.estado, "hielo-15"), 55);
    e.hacer("recorridos.crear", { asignacionId: 1, fecha: hoy(), pedidos: [id] });
    assert.equal(e.estado.entregas[0].historial.at(-1).estado, "fallida");
  },
  "Los reportes incluyen hoy, usan montos netos y todos se pueden generar": () => {
    const e = crearEscenario();
    e.vender({ lineas: [{ productoId: "pulpa-tumbo", cantidad: 3 }] });
    const filtros = { desde: hoy(), hasta: hoy(), buscar: "", orden: "unidades" };
    for (const tipo of Object.keys(reportes)) {
      const { columnas, filas } = generarReporte(e.estado, tipo, filtros);
      assert.ok(filas.every(f => f.length === columnas.length), tipo);
    }
    assert.equal(generarReporte(e.estado, "masVendidos", filtros).filas[0][4], 21.6);
    const ayer = { ...filtros, desde: sumarDias(hoy(), -1), hasta: sumarDias(hoy(), -1) };
    assert.equal(generarReporte(e.estado, "ventas", ayer).filas.length, 0);
  },
};

let fallos = 0;
for (const [nombre, probar] of Object.entries(pruebas)) {
  try {
    probar();
    console.log(`OK: ${nombre}`);
  } catch (error) {
    fallos++;
    console.error(`FALLÓ: ${nombre}\n`, error);
  }
}
console.log(`\n${Object.keys(pruebas).length - fallos} de ${Object.keys(pruebas).length} pruebas aprobadas.`);
process.exitCode = fallos ? 1 : 0;
