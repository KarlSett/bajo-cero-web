import { consumirInsumo, existenciaDe, existenciaInsumo, ingresarInsumo, libre, registrarMovimiento, ubicacionDeposito, vencido } from "../inventario";
import type { Actor, Compra, Deposito, Estado, Familia, Insumo, LineaReceta, Producto, Proveedor } from "../tipos";
import { ahora, buscar, correoValido, enteroPositivo, exigir, fechaValida, hoy, noNegativo, positivo, precisar, redondear, siguienteId, sumar, telefonoValido } from "../util";
import { accion } from "./base";

const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function exigirDepositoActivo(estado: Estado, id: number) {
  const deposito = buscar(estado.depositos, id, "el depósito");
  exigir(deposito.estado === "activo", "El depósito está inactivo.");
  return deposito;
}

type DatosProducto = Omit<Producto, "receta">;
type DatosCompra = Pick<Compra, "id" | "proveedorId" | "fecha" | "llegada" | "observaciones"> & {
  lineas: { insumoId: number; cantidad: number; costo: number }[];
};
type DatosResultado = {
  ordenId: number;
  aprobadas: number;
  rechazadas: number;
  motivoPerdida: string;
  elaboracion: string;
  vencimiento: string;
  depositoId: number;
};

export const accionesOperacion = {
  "familias.guardar": accion("productos.gestionar", "Guardar familia", (estado, datos: Familia) => {
    exigir(datos.nombre.trim(), "Escribe el nombre de la familia.");
    exigir(!estado.familias.some(f => f.id !== datos.id && igual(f.nombre, datos.nombre)), "Ya existe una familia con ese nombre.");
    if (datos.id) Object.assign(buscar(estado.familias, datos.id, "la familia"), datos);
    else estado.familias.push({ ...datos, id: siguienteId(estado, "familias") });
  }),
  "productos.guardar": accion("productos.gestionar", "Guardar producto", (estado, datos: DatosProducto) => {
    exigir(datos.nombre.trim() && datos.categoria.trim() && datos.presentacion.trim() && datos.unidadVenta.trim(), "Completa el nombre, la categoría, la presentación y la unidad de venta.");
    exigir(positivo(datos.precio) && redondear(datos.precio) === datos.precio, "El precio debe ser mayor a 0 y tener hasta dos decimales.");
    exigir(positivo(datos.pesoKg), "El peso debe ser mayor a 0.");
    exigir(Number.isSafeInteger(datos.minimo) && datos.minimo >= 0, "El mínimo debe ser un número entero, desde 0.");
    exigir(!datos.vence || enteroPositivo(datos.diasAlerta), "Indica con cuántos días de anticipación avisar el vencimiento.");
    exigir(datos.imagen.startsWith("/catalogo-oficial/") || datos.imagen.startsWith("data:image/"), "Elige una imagen para el producto.");
    exigir(!estado.productos.some(p => p.id !== datos.id && igual(p.nombre, datos.nombre) && igual(p.presentacion, datos.presentacion)), "Ya existe un producto con ese nombre y esa presentación.");
    datos.familias.forEach(id => buscar(estado.familias, id, "una de las familias"));
    if (datos.id) Object.assign(buscar(estado.productos, datos.id, "el producto"), datos);
    else estado.productos.push({ ...datos, id: `producto-${siguienteId(estado, "productos")}`, receta: [] });
  }),
  "productos.receta": accion("produccion.gestionar", "Guardar receta", (estado, datos: { productoId: string; receta: LineaReceta[] }) => {
    exigir(datos.receta.length, "Agrega al menos un insumo.");
    exigir(new Set(datos.receta.map(l => l.insumoId)).size === datos.receta.length, "Hay un insumo repetido.");
    for (const linea of datos.receta) {
      buscar(estado.insumos, linea.insumoId, "uno de los insumos");
      exigir(positivo(linea.cantidad), "Las cantidades deben ser mayores a 0.");
    }
    buscar(estado.productos, datos.productoId, "el producto").receta = datos.receta;
  }),

  "depositos.guardar": accion("depositos.gestionar", "Guardar depósito", (estado, datos: Deposito) => {
    exigir(datos.nombre.trim() && datos.direccion.trim() && positivo(datos.capacidad), "Completa el nombre, la dirección y una capacidad mayor a 0.");
    exigir(!estado.depositos.some(d => d.id !== datos.id && igual(d.nombre, datos.nombre)), "Ya existe un depósito con ese nombre.");
    if (!datos.id) {
      estado.depositos.push({ ...datos, id: siguienteId(estado, "depositos") });
      return;
    }
    if (datos.estado === "inactivo") {
      const ocupado = estado.existencias.some(e => e.ubicacion === ubicacionDeposito(datos.id) && e.fisica > 0) ||
        estado.existenciasInsumo.some(e => e.depositoId === datos.id && e.cantidad > 0);
      exigir(!ocupado, "Traslada o ajusta las existencias antes de desactivar el depósito.");
    }
    Object.assign(buscar(estado.depositos, datos.id, "el depósito"), datos);
  }),
  "inventario.ingresar": accion("inventario.ajustar", "Registrar ingreso de producto", (
    estado,
    datos: { productoId: string; depositoId: number; cantidad: number; costo: number; elaboracion: string; vencimiento: string; motivo: string },
    actor,
  ) => {
    const producto = buscar(estado.productos, datos.productoId, "el producto");
    exigirDepositoActivo(estado, datos.depositoId);
    exigir(enteroPositivo(datos.cantidad) && noNegativo(datos.costo), "Ingresa una cantidad entera mayor a 0 y un costo válido.");
    exigir(datos.motivo.trim(), "Escribe el motivo del ingreso.");
    validarFechasLote(producto, datos.elaboracion, datos.vencimiento);
    const id = siguienteId(estado, "lotes");
    estado.lotes.push({
      id, codigo: `I-${hoy().replaceAll("-", "")}-${id}`, productoId: producto.id, ordenId: null,
      elaboracion: datos.elaboracion, vencimiento: datos.vencimiento || null, ingreso: ahora(), costoUnitario: datos.costo,
    });
    existenciaDe(estado, id, ubicacionDeposito(datos.depositoId)).fisica = datos.cantidad;
    registrarMovimiento(estado, {
      tipo: "ingreso", articulo: "producto", articuloId: producto.id, loteId: id, cantidad: datos.cantidad,
      origen: "", destino: ubicacionDeposito(datos.depositoId), motivo: datos.motivo.trim(), responsable: actor.nombre, operacion: "Ingreso directo",
    });
  }),
  "inventario.ajustar": accion("inventario.ajustar", "Ajustar existencias", (
    estado, datos: { loteId: number; ubicacion: string; fisica: number; noApta: number; motivo: string }, actor,
  ) => {
    const lote = buscar(estado.lotes, datos.loteId, "el lote");
    const actual = estado.existencias.find(e => e.loteId === datos.loteId && e.ubicacion === datos.ubicacion);
    exigir(actual && datos.ubicacion.startsWith("D"), "Solo se pueden ajustar existencias que están en un depósito.");
    exigir([datos.fisica, datos.noApta].every(v => Number.isSafeInteger(v) && v >= 0), "Las cantidades deben ser números enteros, desde 0.");
    exigir(datos.fisica >= actual.reservada + datos.noApta, `Hay ${actual.reservada} unidades reservadas. Primero resuelve esas reservas.`);
    exigir(datos.motivo.trim(), "Escribe el motivo del ajuste.");
    exigir(datos.fisica !== actual.fisica || datos.noApta !== actual.noApta, "No cambiaste ninguna cantidad.");
    const diferencia = datos.fisica - actual.fisica;
    registrarAjuste(estado, {
      articulo: `${buscar(estado.productos, lote.productoId, "el producto").nombre} · ${lote.codigo}`,
      ubicacion: datos.ubicacion, anterior: actual.fisica, resultante: datos.fisica, motivo: datos.motivo.trim(),
    }, actor);
    registrarMovimiento(estado, {
      tipo: "ajuste", articulo: "producto", articuloId: lote.productoId, loteId: lote.id, cantidad: Math.abs(diferencia),
      origen: diferencia < 0 ? datos.ubicacion : "", destino: diferencia >= 0 ? datos.ubicacion : "",
      motivo: `${datos.motivo.trim()} · No aptas: ${actual.noApta} → ${datos.noApta}`, responsable: actor.nombre, operacion: "Ajuste",
    });
    actual.fisica = datos.fisica;
    actual.noApta = datos.noApta;
  }),
  "inventario.trasladar": accion("inventario.ajustar", "Trasladar existencias", (
    estado, datos: { loteId: number; ubicacion: string; depositoId: number; cantidad: number; motivo: string }, actor,
  ) => {
    const lote = buscar(estado.lotes, datos.loteId, "el lote");
    const origen = estado.existencias.find(e => e.loteId === datos.loteId && e.ubicacion === datos.ubicacion);
    exigir(origen && datos.ubicacion.startsWith("D"), "Solo se puede trasladar desde un depósito.");
    exigirDepositoActivo(estado, datos.depositoId);
    const destino = ubicacionDeposito(datos.depositoId);
    exigir(destino !== datos.ubicacion, "Elige un depósito diferente.");
    exigir(enteroPositivo(datos.cantidad) && datos.cantidad <= libre(origen), `Solo se pueden trasladar ${libre(origen)} unidades libres.`);
    exigir(datos.motivo.trim(), "Escribe el motivo del traslado.");
    origen.fisica -= datos.cantidad;
    existenciaDe(estado, lote.id, destino).fisica += datos.cantidad;
    registrarMovimiento(estado, {
      tipo: "traslado", articulo: "producto", articuloId: lote.productoId, loteId: lote.id, cantidad: datos.cantidad,
      origen: datos.ubicacion, destino, motivo: datos.motivo.trim(), responsable: actor.nombre, operacion: "Traslado",
    });
  }),

  "insumos.guardar": accion("insumos.gestionar", "Guardar insumo", (estado, datos: Omit<Insumo, "costoPromedio">) => {
    exigir(datos.nombre.trim() && datos.unidad.trim() && noNegativo(datos.minimo), "Completa el nombre, la unidad y un mínimo desde 0.");
    exigirDepositoActivo(estado, datos.depositoId);
    exigir(!estado.insumos.some(i => i.id !== datos.id && igual(i.nombre, datos.nombre)), "Ya existe un insumo con ese nombre.");
    if (datos.id) Object.assign(buscar(estado.insumos, datos.id, "el insumo"), datos);
    else estado.insumos.push({ ...datos, id: siguienteId(estado, "insumos"), costoPromedio: 0 });
  }),
  "insumos.ajustar": accion("inventario.ajustar", "Ajustar insumo", (
    estado, datos: { insumoId: number; depositoId: number; cantidad: number; motivo: string }, actor,
  ) => {
    const insumo = buscar(estado.insumos, datos.insumoId, "el insumo");
    exigirDepositoActivo(estado, datos.depositoId);
    exigir(noNegativo(datos.cantidad), "La cantidad no puede ser negativa.");
    exigir(datos.motivo.trim(), "Escribe el motivo del ajuste.");
    let fila = estado.existenciasInsumo.find(e => e.insumoId === insumo.id && e.depositoId === datos.depositoId);
    if (!fila) {
      fila = { insumoId: insumo.id, depositoId: datos.depositoId, cantidad: 0 };
      estado.existenciasInsumo.push(fila);
    }
    const cantidad = precisar(datos.cantidad);
    const diferencia = precisar(cantidad - fila.cantidad);
    exigir(diferencia, "No cambiaste la cantidad.");
    const ubicacion = ubicacionDeposito(datos.depositoId);
    registrarAjuste(estado, { articulo: insumo.nombre, ubicacion, anterior: fila.cantidad, resultante: cantidad, motivo: datos.motivo.trim() }, actor);
    registrarMovimiento(estado, {
      tipo: "ajuste", articulo: "insumo", articuloId: String(insumo.id), loteId: null, cantidad: Math.abs(diferencia),
      origen: diferencia < 0 ? ubicacion : "", destino: diferencia > 0 ? ubicacion : "",
      motivo: datos.motivo.trim(), responsable: actor.nombre, operacion: "Ajuste",
    });
    fila.cantidad = cantidad;
  }),
  "proveedores.guardar": accion("proveedores.gestionar", "Guardar proveedor", (estado, datos: Proveedor) => {
    exigir(datos.razonSocial.trim() && datos.contacto.trim(), "Completa la razón social y la persona de contacto.");
    exigir(/^\d{5,15}$/.test(datos.nit), "El NIT debe tener entre 5 y 15 números.");
    exigir(datos.telefonos.length && datos.telefonos.every(telefonoValido), "Ingresa al menos un teléfono válido. Separa varios con comas.");
    exigir(!datos.correo || correoValido(datos.correo), "Ingresa un correo válido.");
    exigir(!estado.proveedores.some(p => p.id !== datos.id && p.nit === datos.nit), "Ese NIT ya está registrado.");
    if (datos.id) Object.assign(buscar(estado.proveedores, datos.id, "el proveedor"), datos);
    else estado.proveedores.push({ ...datos, id: siguienteId(estado, "proveedores") });
  }),

  "compras.guardar": accion("compras.gestionar", "Guardar orden de compra", (estado, datos: DatosCompra, actor) => {
    const proveedor = buscar(estado.proveedores, datos.proveedorId, "el proveedor");
    exigir(proveedor.estado === "activo", "El proveedor está inactivo.");
    exigir(fechaValida(datos.fecha) && (!datos.llegada || (fechaValida(datos.llegada) && datos.llegada >= datos.fecha)), "La llegada no puede ser anterior al pedido.");
    exigir(datos.lineas.length, "Agrega al menos un insumo.");
    exigir(new Set(datos.lineas.map(l => l.insumoId)).size === datos.lineas.length, "Hay un insumo repetido.");
    for (const linea of datos.lineas) {
      const insumo = buscar(estado.insumos, linea.insumoId, "uno de los insumos");
      exigir(insumo.estado === "activo", `«${insumo.nombre}» está inactivo.`);
      exigir(positivo(linea.cantidad) && positivo(linea.costo), "Las cantidades y los costos deben ser mayores a 0.");
    }
    const lineas = datos.lineas.map(l => ({ ...l, recibida: 0 }));
    if (datos.id) {
      const compra = buscar(estado.compras, datos.id, "la compra");
      exigir(compra.estado === "pedida", "Solo se puede editar una compra que todavía no fue recibida.");
      Object.assign(compra, datos, { lineas });
    } else {
      estado.compras.push({ ...datos, id: siguienteId(estado, "compras"), lineas, estado: "pedida", recepciones: [], responsable: actor.nombre });
    }
  }),
  "compras.recibir": accion("compras.recibir", "Recibir compra", (
    estado, datos: { compraId: number; clave: string; depositoId: number; lineas: { insumoId: number; cantidad: number }[] }, actor,
  ) => {
    const compra = buscar(estado.compras, datos.compraId, "la compra");
    if (compra.recepciones.some(r => r.clave === datos.clave)) return;
    exigir(compra.estado === "pedida" || compra.estado === "parcial", "Esta compra ya fue recibida o cancelada.");
    exigirDepositoActivo(estado, datos.depositoId);
    exigir(datos.lineas.every(l => noNegativo(l.cantidad)), "Las cantidades no pueden ser negativas.");
    const lineas = datos.lineas.filter(l => l.cantidad > 0);
    exigir(lineas.length, "Indica qué cantidad llegó.");
    for (const { insumoId, cantidad } of lineas) {
      const linea = compra.lineas.find(l => l.insumoId === insumoId);
      exigir(linea && precisar(linea.recibida + cantidad) <= linea.cantidad, "La cantidad recibida supera lo que falta recibir.");
      linea.recibida = precisar(linea.recibida + cantidad);
      ingresarInsumo(estado, insumoId, datos.depositoId, cantidad, linea.costo, {
        tipo: "compra", motivo: "Recepción de compra", responsable: actor.nombre, operacion: `Compra ${compra.id}`,
      });
    }
    compra.recepciones.push({ clave: datos.clave, fecha: ahora(), depositoId: datos.depositoId, responsable: actor.nombre, lineas });
    compra.estado = compra.lineas.every(l => l.recibida === l.cantidad) ? "recibida" : "parcial";
  }),
  "compras.cancelar": accion("compras.gestionar", "Cancelar compra", (estado, datos: { compraId: number; motivo: string }) => {
    const compra = buscar(estado.compras, datos.compraId, "la compra");
    exigir(compra.estado === "pedida", "Solo se puede cancelar una compra que todavía no fue recibida.");
    exigir(datos.motivo.trim(), "Escribe el motivo de la cancelación.");
    compra.estado = "cancelada";
    compra.observaciones = `${compra.observaciones} Cancelada: ${datos.motivo.trim()}`.trim();
  }),

  "produccion.crear": accion("produccion.gestionar", "Crear orden de producción", (
    estado, datos: { productoId: string; cantidad: number; planificada: string; observaciones: string }, actor,
  ) => {
    const producto = buscar(estado.productos, datos.productoId, "el producto");
    exigir(producto.receta.length, "Este producto no tiene receta. Agrégala antes de crear la orden.");
    exigir(enteroPositivo(datos.cantidad), "La cantidad debe ser un número entero mayor a 0.");
    exigir(fechaValida(datos.planificada), "Elige la fecha planificada.");
    const id = siguienteId(estado, "ordenes");
    estado.ordenes.push({
      ...datos, id, codigoLote: `L-${hoy().replaceAll("-", "")}-${id}`, creada: ahora(), inicio: null, fin: null, estado: "planificada",
      insumos: producto.receta.map(l => ({ insumoId: l.insumoId, prevista: precisar(l.cantidad * datos.cantidad), consumida: 0, costo: 0, depositos: [] })),
      aprobadas: 0, rechazadas: 0, motivoPerdida: "", costoTotal: 0, costoUnitario: null, responsable: actor.nombre,
    });
  }),
  /** Devuelve los faltantes sin lanzar un error para que la alerta se pueda guardar. */
  "produccion.iniciar": accion("produccion.gestionar", "Iniciar producción", (estado, datos: { ordenId: number }, actor) => {
    const orden = buscar(estado.ordenes, datos.ordenId, "la orden");
    exigir(orden.estado === "planificada", "Solo se puede iniciar una orden planificada.");
    const faltantes = orden.insumos.flatMap(linea => {
      const insumo = buscar(estado.insumos, linea.insumoId, "el insumo");
      const falta = precisar(linea.prevista - existenciaInsumo(estado, linea.insumoId));
      return falta > 0 ? [`${insumo.nombre}: faltan ${falta} ${insumo.unidad}`] : [];
    });
    const clave = `faltante-${orden.id}`;
    estado.alertas = estado.alertas.filter(a => a.clave !== clave);
    if (faltantes.length) {
      estado.alertas.push({ clave, tipo: "Insumos insuficientes", texto: `Orden ${orden.id}. ${faltantes.join("; ")}.`, fecha: ahora() });
      return faltantes;
    }
    for (const linea of orden.insumos) agregarConsumo(estado, orden.id, linea.insumoId, linea.prevista, actor);
    orden.estado = "en_proceso";
    orden.inicio = ahora();
    return faltantes;
  }),
  "produccion.consumir": accion("produccion.gestionar", "Registrar consumo adicional", (
    estado, datos: { ordenId: number; insumoId: number; cantidad: number }, actor,
  ) => {
    exigir(buscar(estado.ordenes, datos.ordenId, "la orden").estado === "en_proceso", "La orden debe estar en proceso.");
    exigir(positivo(datos.cantidad), "La cantidad debe ser mayor a 0.");
    agregarConsumo(estado, datos.ordenId, datos.insumoId, precisar(datos.cantidad), actor);
  }),
  "produccion.completar": accion("produccion.gestionar", "Completar producción", (estado, datos: DatosResultado, actor) => {
    const orden = buscar(estado.ordenes, datos.ordenId, "la orden");
    exigir(orden.estado === "en_proceso", "Solo se puede completar una orden en proceso.");
    const producto = buscar(estado.productos, orden.productoId, "el producto");
    exigir([datos.aprobadas, datos.rechazadas].every(v => Number.isSafeInteger(v) && v >= 0) && datos.aprobadas + datos.rechazadas > 0, "Indica cuántas unidades se aprobaron y rechazaron.");
    exigir(!datos.rechazadas || datos.motivoPerdida.trim(), "Explica por qué hubo unidades rechazadas o perdidas.");
    orden.costoTotal = redondear(sumar(orden.insumos, i => i.costo));
    orden.costoUnitario = datos.aprobadas ? precisar(orden.costoTotal / datos.aprobadas) : null;
    if (datos.aprobadas) {
      exigirDepositoActivo(estado, datos.depositoId);
      validarFechasLote(producto, datos.elaboracion, datos.vencimiento);
      const id = siguienteId(estado, "lotes");
      estado.lotes.push({
        id, codigo: orden.codigoLote, productoId: producto.id, ordenId: orden.id, elaboracion: datos.elaboracion,
        vencimiento: datos.vencimiento || null, ingreso: ahora(), costoUnitario: orden.costoUnitario ?? 0,
      });
      const destino = ubicacionDeposito(datos.depositoId);
      existenciaDe(estado, id, destino).fisica = datos.aprobadas;
      registrarMovimiento(estado, {
        tipo: "produccion", articulo: "producto", articuloId: producto.id, loteId: id, cantidad: datos.aprobadas,
        origen: "", destino, motivo: "Ingreso de producción", responsable: actor.nombre, operacion: `Producción ${orden.id}`,
      });
    }
    Object.assign(orden, {
      estado: "completada", fin: ahora(), aprobadas: datos.aprobadas, rechazadas: datos.rechazadas, motivoPerdida: datos.motivoPerdida.trim(),
    });
  }),
  "produccion.cancelar": accion("produccion.gestionar", "Cancelar producción", (estado, datos: { ordenId: number; motivo: string }, actor) => {
    const orden = buscar(estado.ordenes, datos.ordenId, "la orden");
    exigir(orden.estado === "planificada" || orden.estado === "en_proceso", "Una orden terminada no se puede cancelar.");
    exigir(datos.motivo.trim(), "Escribe el motivo de la cancelación.");
    for (const linea of orden.insumos) {
      for (const usado of linea.depositos) {
        ingresarInsumo(estado, linea.insumoId, usado.depositoId, usado.cantidad, usado.costo, {
          tipo: "devolucion", motivo: datos.motivo.trim(), responsable: actor.nombre, operacion: `Producción ${orden.id}`,
        });
      }
    }
    Object.assign(orden, { estado: "cancelada", fin: ahora(), observaciones: `${orden.observaciones} Cancelada: ${datos.motivo.trim()}`.trim() });
    estado.alertas = estado.alertas.filter(a => a.clave !== `faltante-${orden.id}`);
  }),
};

function registrarAjuste(estado: Estado, datos: { articulo: string; ubicacion: string; anterior: number; resultante: number; motivo: string }, actor: Actor) {
  estado.ajustes.push({ ...datos, id: siguienteId(estado, "ajustes"), fecha: ahora(), responsable: actor.nombre });
}

function validarFechasLote(producto: Producto, elaboracion: string, vencimiento: string) {
  exigir(fechaValida(elaboracion) && elaboracion <= hoy(), "La fecha de elaboración no puede ser posterior a hoy.");
  exigir(!producto.vence || fechaValida(vencimiento), "Este producto necesita una fecha de vencimiento.");
  if (!vencimiento) return;
  exigir(fechaValida(vencimiento) && vencimiento > elaboracion, "El vencimiento debe ser posterior a la elaboración.");
  exigir(!vencido({ vencimiento } as Parameters<typeof vencido>[0]), "No se puede ingresar un lote que ya venció.");
}

function agregarConsumo(estado: Estado, ordenId: number, insumoId: number, cantidad: number, actor: Actor) {
  const orden = buscar(estado.ordenes, ordenId, "la orden");
  const usados = consumirInsumo(estado, insumoId, cantidad, {
    tipo: "consumo", motivo: "Consumo en producción", responsable: actor.nombre, operacion: `Producción ${ordenId}`,
  });
  let linea = orden.insumos.find(i => i.insumoId === insumoId);
  if (!linea) {
    linea = { insumoId, prevista: 0, consumida: 0, costo: 0, depositos: [] };
    orden.insumos.push(linea);
  }
  linea.consumida = precisar(linea.consumida + cantidad);
  linea.costo = precisar(linea.costo + sumar(usados, u => u.cantidad * u.costo));
  linea.depositos.push(...usados);
}
