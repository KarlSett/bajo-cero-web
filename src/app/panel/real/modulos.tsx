"use client";
import { useState, type ReactNode } from "react";
import type { Grupo } from "../gestion/marco-panel";
import Dialogo from "../dialogo";
import useConsulta from "../use-consulta";
import { Boton, Detalles, Pestanas, Tabla, activoInactivo, type Columna } from "../gestion/ui";
import { fecha, fechaHora, medios, moneda, numero } from "../gestion/textos";
import { descargarExcel } from "../gestion/excel";
import base from "../centro.module.css";
import { Estado, ModuloCrud, ModuloLista, estado, useEnviar, useLista, useOpciones, type ConfigCrud } from "./recurso";

/** Secciones conectadas a la API de Render. El menú solo muestra las que permite el rol. */
export const gruposApi: Grupo[] = [
  { nombre: "Ventas", modulos: [
    { id: "ventas", titulo: "Ventas", permiso: "ventas.leer", detalle: "Ventas, saldos y pagos registrados." },
    { id: "promociones", titulo: "Promociones", permiso: "promociones.leer", detalle: "Descuentos con vigencia y productos." },
    { id: "prestamos", titulo: "Préstamos de envases", permiso: "activos.leer", detalle: "Botellones y dispensers prestados." },
  ] },
  { nombre: "Catálogo y stock", modulos: [
    { id: "catalogo", titulo: "Catálogo", permiso: "productos.leer", detalle: "Productos, precios y formatos de venta." },
    { id: "inventario", titulo: "Inventario", permiso: "inventario.leer", detalle: "Lotes, existencias y movimientos." },
    { id: "almacenes", titulo: "Almacenes", permiso: "almacenes.leer", detalle: "Lugares donde se guarda el stock." },
    { id: "alertas", titulo: "Alertas", permiso: "alertas.leer", detalle: "Stock mínimo y vencimientos." },
  ] },
  { nombre: "Compras y producción", modulos: [
    { id: "proveedores", titulo: "Proveedores", permiso: "proveedores.leer", detalle: "Empresas que venden insumos." },
    { id: "insumos", titulo: "Insumos", permiso: "insumos.leer", detalle: "Materiales para producir." },
    { id: "compras", titulo: "Compras", permiso: "compras.leer", detalle: "Órdenes de compra y recepciones." },
    { id: "produccion", titulo: "Producción", permiso: "produccion.leer", detalle: "Órdenes de producción y lotes." },
  ] },
  { nombre: "Control", modulos: [
    { id: "reportes", titulo: "Reportes", permiso: "reportes.leer", detalle: "Ventas, inventario, cobranza y más." },
    { id: "auditoria", titulo: "Auditoría", permiso: "auditoria.leer", detalle: "Quién cambió qué y cuándo." },
  ] },
];

/* ---------- Tipos de la API ---------- */
type Producto = { productoId: number; nombre: string; categoria: string; presentacion: string; precio: number; estado: string; disponible: number; bajoMinimo: boolean; cantidadFormatos: number };
type Formato = { formatoId: number; nombre: string; unidadesPorPaquete: number; pesoPaquete: number; precioPaquete: number; estado: string; disponible: number };
type Proveedor = { proveedorId: number; razonSocial: string; nit: string; nombreContacto: string; correo: string; telefonos: string[]; estado: string };
type Almacen = { almacenamientoId: number; nombre: string; tipo: string; descripcion: string; capacidad: number | null; estado: string };
type Insumo = { insumoId: number; nombre: string; unidadMedida: string; nivelMinimo: number; estado: string; existencia?: number; existenciaTotal?: number; bajoMinimo?: boolean };
type Promocion = { promocionId: number; nombre: string; tipoDescuento: string; valorDescuento: number; fechaInicio: string; fechaFin: string; combinable: boolean; estado: string };
type TipoActivo = { tipoActivoId: number; nombre: string; valorReposicion: number; estado: string };
type Prestamo = { prestamoId: number; cliente?: string; clienteId: number; tipoActivo?: string; cantidad: number; pendiente?: number; fechaEntrega: string; plazoDevolucion: string | null; estado: string };
type Venta = { ventaId: number; cliente: string | null; tipo: string; fecha: string; total: number; pagado: number; saldo: number; estado: string; estadoPago: string; pedidoClienteId: number | null };
type Lote = { loteId: number; codigoLote: string; producto: string; fechaElaboracion: string; fechaVencimiento: string | null; disponible: number; reservado: number; noApta: number; vencido: boolean; proximoAVencer: boolean; estado: string };
type Orden = { ordenId: number; producto: string; fechaCreacion: string; cantidadPlanificada: number; estado: string; cantidadLotes: number };
type Compra = { pedidoCompraId?: number; pedidoId?: number; proveedor?: string; fechaPedido: string; estado: string; total?: number };
type Alerta = { alertaId: number; tipo: string; mensaje?: string; descripcion?: string; fecha?: string; fechaGeneracion?: string; estado: string };
type Auditoria = { auditoriaId: number; fechaHora: string; empleadoId: number | null; clienteId: number | null; entidad: string; registroId: string; operacion: string };

const si = (v: boolean) => (v ? "Sí" : "No");

/* ---------- Configuración de mantenimientos ---------- */
const proveedores: ConfigCrud<Proveedor> = {
  ruta: "proveedores", id: x => x.proveedorId, nombre: x => x.razonSocial, singular: "proveedor",
  crear: "proveedores.crear", editar: "proveedores.actualizar", buscar: x => `${x.razonSocial} ${x.nit} ${x.nombreContacto}`,
  columnas: [
    { titulo: "Proveedor", celda: x => <><strong>{x.razonSocial}</strong><br /><small>NIT {x.nit || "—"}</small></> },
    { titulo: "Contacto", celda: x => <>{x.nombreContacto || "—"}<br /><small>{x.telefonos?.join(" · ")}</small></> },
    { titulo: "Estado", celda: x => estado(x.estado) },
  ],
  campos: [
    { n: "razonSocial", t: "Razón social" }, { n: "nit", t: "NIT", opcional: true }, { n: "direccion", t: "Dirección", opcional: true },
    { n: "nombreContacto", t: "Persona de contacto", opcional: true }, { n: "correo", t: "Correo", opcional: true },
    { n: "telefonos", t: "Teléfonos", tipo: "lineas", opcional: true },
    { n: "estado", t: "Estado", tipo: "lista", opciones: activoInactivo, solo: "editar" },
  ],
};

const almacenes: ConfigCrud<Almacen> = {
  ruta: "almacenes", id: x => x.almacenamientoId, nombre: x => x.nombre, singular: "almacén",
  crear: "almacenes.crear", editar: "almacenes.actualizar",
  columnas: [
    { titulo: "Almacén", celda: x => <><strong>{x.nombre}</strong><br /><small>{x.descripcion}</small></> },
    { titulo: "Tipo", celda: x => x.tipo === "refrigerado" ? "Refrigerado" : "General" },
    { titulo: "Capacidad", celda: x => x.capacidad ?? "—", numero: true },
    { titulo: "Estado", celda: x => estado(x.estado) },
  ],
  campos: [
    { n: "nombre", t: "Nombre" }, { n: "tipo", t: "Tipo", tipo: "lista", opciones: [["general", "General"], ["refrigerado", "Refrigerado"]] },
    { n: "descripcion", t: "Descripción", opcional: true }, { n: "direccionReferencia", t: "Ubicación", opcional: true },
    { n: "capacidad", t: "Capacidad", tipo: "numero", opcional: true },
    { n: "estado", t: "Estado", tipo: "lista", opciones: activoInactivo, solo: "editar" },
  ],
};

const tiposActivo: ConfigCrud<TipoActivo> = {
  ruta: "activos/tipos", paginada: false, id: x => x.tipoActivoId, nombre: x => x.nombre, singular: "tipo de envase",
  crear: "activos.reponer", editar: "activos.reponer",
  columnas: [
    { titulo: "Tipo", celda: x => <strong>{x.nombre}</strong> },
    { titulo: "Valor de reposición", celda: x => moneda(x.valorReposicion), numero: true },
    { titulo: "Estado", celda: x => estado(x.estado) },
  ],
  campos: [{ n: "nombre", t: "Nombre" }, { n: "valorReposicion", t: "Valor de reposición (Bs)", tipo: "decimal" }, { n: "estado", t: "Estado", tipo: "lista", opciones: activoInactivo }],
};

/* ---------- Pantallas ---------- */

function Catalogo({ permisos }: { permisos: string[] }) {
  const [formatos, setFormatos] = useState<Producto | null>(null);
  const config: ConfigCrud<Producto> = {
    ruta: "productos", id: x => x.productoId, nombre: x => x.nombre, singular: "producto", detalle: true,
    crear: "productos.crear", editar: "productos.actualizar", buscar: x => `${x.nombre} ${x.categoria} ${x.presentacion}`,
    columnas: [
      { titulo: "Producto", celda: x => <><strong>{x.nombre}</strong><br /><small>{x.presentacion}</small></> },
      { titulo: "Categoría", celda: x => x.categoria },
      { titulo: "Precio", celda: x => moneda(x.precio), numero: true },
      { titulo: "Disponible", celda: x => <>{numero(x.disponible)}{x.bajoMinimo && <><br /><small style={{ color: "var(--peligro, #c0392b)" }}>Bajo el mínimo</small></>}</>, numero: true },
      { titulo: "Estado", celda: x => estado(x.estado) },
    ],
    extra: x => permisos.includes("formatos.leer") && <Boton onClick={() => setFormatos(x)}>Formatos ({x.cantidadFormatos})</Boton>,
    campos: [
      { n: "nombre", t: "Nombre" }, { n: "categoria", t: "Categoría" }, { n: "presentacion", t: "Presentación" },
      { n: "descripcion", t: "Descripción", tipo: "area", opcional: true },
      { n: "unidadVenta", t: "Se vende por", tipo: "lista", opciones: [["unidad", "Unidad"], ["pack", "Pack"]] },
      { n: "precio", t: "Precio (Bs)", tipo: "decimal" }, { n: "pesoUnitario", t: "Peso (kg)", tipo: "decimal" },
      { n: "nivelMinimo", t: "Stock mínimo", tipo: "numero" }, { n: "imagenUrl", t: "Dirección de la imagen", opcional: true },
      { n: "sujetoVencimiento", t: "Tiene fecha de vencimiento", tipo: "si" },
      { n: "plazoAlertaVencimiento", t: "Avisar días antes de vencer", tipo: "numero", opcional: true },
      { n: "esRetornable", t: "Usa envase retornable", tipo: "si" },
      { n: "estado", t: "Estado", tipo: "lista", opciones: activoInactivo, solo: "editar" },
    ],
  };
  return (
    <>
      <ModuloCrud config={config} permisos={permisos} />
      {formatos && <Dialogo titulo={`Formatos de ${formatos.nombre}`} cerrar={() => setFormatos(null)}><Formatos producto={formatos} permisos={permisos} /></Dialogo>}
    </>
  );
}

function Formatos({ producto, permisos }: { producto: Producto; permisos: string[] }) {
  const config: ConfigCrud<Formato> = {
    ruta: `productos/${producto.productoId}/formatos`, paginada: false, id: x => x.formatoId, nombre: x => x.nombre, singular: "formato",
    crear: "formatos.crear", editar: "formatos.actualizar",
    columnas: [
      { titulo: "Formato", celda: x => <><strong>{x.nombre}</strong><br /><small>{x.unidadesPorPaquete} unidad(es) · {numero(x.pesoPaquete)} kg</small></> },
      { titulo: "Precio", celda: x => moneda(x.precioPaquete), numero: true },
      { titulo: "Disponible", celda: x => numero(x.disponible), numero: true },
      { titulo: "Estado", celda: x => estado(x.estado) },
    ],
    campos: [
      { n: "nombre", t: "Nombre" }, { n: "unidadesPorPaquete", t: "Unidades por paquete", tipo: "numero" },
      { n: "pesoPaquete", t: "Peso del paquete (kg)", tipo: "decimal" }, { n: "precioPaquete", t: "Precio (Bs)", tipo: "decimal" },
      { n: "estado", t: "Estado", tipo: "lista", opciones: activoInactivo, solo: "editar" },
    ],
  };
  return <ModuloCrud config={config} permisos={permisos} />;
}

function Insumos({ permisos }: { permisos: string[] }) {
  const almacenesOp = useOpciones<Almacen>("almacenes", x => x.almacenamientoId, x => x.nombre);
  const config: ConfigCrud<Insumo> = {
    ruta: "insumos", id: x => x.insumoId, nombre: x => x.nombre, singular: "insumo", detalle: true,
    crear: "insumos.crear", editar: "insumos.actualizar",
    columnas: [
      { titulo: "Insumo", celda: x => <strong>{x.nombre}</strong> },
      { titulo: "Existencia", celda: x => `${numero(x.existenciaTotal ?? x.existencia ?? 0)} ${x.unidadMedida}`, numero: true },
      { titulo: "Mínimo", celda: x => numero(x.nivelMinimo), numero: true },
      { titulo: "Estado", celda: x => x.bajoMinimo ? estado("pendiente") : estado(x.estado) },
    ],
    campos: [
      { n: "nombre", t: "Nombre" }, { n: "descripcion", t: "Descripción", opcional: true },
      { n: "unidadMedida", t: "Unidad de medida", ayuda: "Por ejemplo: unidad, litro, kg." },
      { n: "nivelMinimo", t: "Stock mínimo", tipo: "decimal" }, { n: "imagenUrl", t: "Dirección de la imagen", opcional: true },
      { n: "almacenamientoIds", t: "Dónde se guarda", tipo: "varios", opciones: almacenesOp, solo: "crear" },
      { n: "estado", t: "Estado", tipo: "lista", opciones: activoInactivo, solo: "editar" },
    ],
  };
  return <ModuloCrud config={config} permisos={permisos} />;
}

function Promociones({ permisos }: { permisos: string[] }) {
  const productos = useOpciones<Producto>("productos", x => x.productoId, x => x.nombre);
  const config: ConfigCrud<Promocion> = {
    ruta: "promociones", id: x => x.promocionId, nombre: x => x.nombre, singular: "promoción", detalle: true,
    crear: "promociones.crear", editar: "promociones.actualizar",
    columnas: [
      { titulo: "Promoción", celda: x => <strong>{x.nombre}</strong> },
      { titulo: "Descuento", celda: x => x.tipoDescuento === "porcentaje" ? `${x.valorDescuento} %` : moneda(x.valorDescuento), numero: true },
      { titulo: "Vigencia", celda: x => `${fecha(x.fechaInicio)} al ${fecha(x.fechaFin)}` },
      { titulo: "Se combina", celda: x => si(x.combinable) },
      { titulo: "Estado", celda: x => estado(x.estado) },
    ],
    campos: [
      { n: "nombre", t: "Nombre" }, { n: "descripcion", t: "Descripción", opcional: true },
      { n: "tipoDescuento", t: "Tipo de descuento", tipo: "lista", opciones: [["porcentaje", "Porcentaje"], ["monto", "Monto fijo (Bs)"]] },
      { n: "valorDescuento", t: "Valor", tipo: "decimal" }, { n: "condiciones", t: "Condiciones", tipo: "area", opcional: true },
      { n: "fechaInicio", t: "Desde", tipo: "fecha" }, { n: "fechaFin", t: "Hasta", tipo: "fecha" },
      { n: "combinable", t: "Se puede combinar con otras", tipo: "si" },
      { n: "productoIds", t: "Productos incluidos", tipo: "varios", opciones: productos },
      { n: "estado", t: "Estado", tipo: "lista", opciones: [["activa", "Activa"], ["inactiva", "Inactiva"]], solo: "editar" },
    ],
  };
  return <ModuloCrud config={config} permisos={permisos} />;
}

function Prestamos({ permisos }: { permisos: string[] }) {
  return (
    <section className={base.surface}>
      <Pestanas opciones={["Préstamos", "Tipos de envase"]}>
        {p => p === "Préstamos"
          ? <ModuloLista<Prestamo> ruta="activos/prestamos" clave={x => x.prestamoId} buscar={x => `${x.cliente ?? x.clienteId} ${x.tipoActivo ?? ""}`}
              vacio="No hay envases prestados." columnas={[
                { titulo: "Cliente", celda: x => x.cliente ?? `Cliente ${x.clienteId}` },
                { titulo: "Envase", celda: x => x.tipoActivo ?? "—" },
                { titulo: "Cantidad", celda: x => `${x.cantidad}${x.pendiente !== undefined ? ` (${x.pendiente} pendientes)` : ""}`, numero: true },
                { titulo: "Entrega", celda: x => fecha(x.fechaEntrega) }, { titulo: "Devolver hasta", celda: x => fecha(x.plazoDevolucion) },
                { titulo: "Estado", celda: x => estado(x.estado) },
              ]} />
          : <ModuloCrud config={tiposActivo} permisos={permisos} />}
      </Pestanas>
    </section>
  );
}

function Ventas() {
  const [abierta, setAbierta] = useState<number | null>(null);
  return (
    <section className={base.surface}>
      <ModuloLista<Venta> ruta="ventas" clave={x => x.ventaId} buscar={x => `${x.ventaId} ${x.cliente ?? ""} ${x.estado}`}
        vacio="Todavía no hay ventas." columnas={[
          { titulo: "N.º", celda: x => <strong>{x.ventaId}</strong> },
          { titulo: "Fecha", celda: x => fechaHora(x.fecha) },
          { titulo: "Cliente", celda: x => x.cliente ?? "Sin cliente" },
          { titulo: "Origen", celda: x => (x.pedidoClienteId ? `Pedido ${x.pedidoClienteId}` : "Local") },
          { titulo: "Total", celda: x => moneda(x.total), numero: true },
          { titulo: "Saldo", celda: x => moneda(x.saldo), numero: true },
          { titulo: "Estado", celda: x => <>{estado(x.estado)} {estado(x.estadoPago)}</> },
          { titulo: "", celda: x => <Boton onClick={() => setAbierta(x.ventaId)}>Ver</Boton> },
        ]} />
      {abierta && <Dialogo titulo={`Venta ${abierta}`} cerrar={() => setAbierta(null)}><DetalleVenta id={abierta} /></Dialogo>}
    </section>
  );
}

type LineaVenta = { producto: string; formato: string; codigoLote: string; cantidadPaquetes: number; precioUnitarioCobrado: number; importe: number };
type PagoVenta = { pagoId: number; fecha: string; importe: number; medio: string; estado: string };
function DetalleVenta({ id }: { id: number }) {
  const { datos: v, cargando, error, recargar } = useConsulta<(Venta & { subtotal: number; descuentoTotal: number; costoEnvio: number; lineas: LineaVenta[]; pagos: PagoVenta[] }) | null>(`ventas/${id}`, null);
  if (!v) return <Estado cargando={cargando} error={error} recargar={recargar} />;
  return (
    <div style={{ padding: "0 24px 24px" }}>
      <Detalles datos={[["Cliente", v.cliente ?? "Sin cliente"], ["Fecha", fechaHora(v.fecha)], ["Tipo", v.tipo === "credito" ? "Crédito" : "Contado"],
        ["Subtotal", moneda(v.subtotal)], ["Descuento", moneda(v.descuentoTotal)], ["Envío", moneda(v.costoEnvio)], ["Total", moneda(v.total)],
        ["Pagado", moneda(v.pagado)], ["Saldo", moneda(v.saldo)]]} />
      <h3>Productos</h3>
      <Tabla filas={v.lineas} clave={l => `${l.codigoLote}-${l.formato}`} columnas={[
        { titulo: "Producto", celda: l => <>{l.producto}<br /><small>{l.formato} · lote {l.codigoLote}</small></> },
        { titulo: "Cantidad", celda: l => l.cantidadPaquetes, numero: true },
        { titulo: "Precio", celda: l => moneda(l.precioUnitarioCobrado), numero: true },
        { titulo: "Importe", celda: l => moneda(l.importe), numero: true },
      ]} />
      <h3>Pagos</h3>
      <Tabla filas={v.pagos} clave={p => p.pagoId} vacio="Sin pagos." columnas={[
        { titulo: "Fecha", celda: p => fechaHora(p.fecha) }, { titulo: "Medio", celda: p => medios[p.medio as keyof typeof medios] ?? p.medio },
        { titulo: "Importe", celda: p => moneda(p.importe), numero: true }, { titulo: "Estado", celda: p => estado(p.estado) },
      ]} />
    </div>
  );
}

function Inventario() {
  return (
    <section className={base.surface}>
      <Pestanas opciones={["Lotes", "Existencias", "Movimientos"]}>
        {p => p === "Lotes"
          ? <ModuloLista<Lote> ruta="inventario/lotes" clave={x => x.loteId} buscar={x => `${x.codigoLote} ${x.producto}`} vacio="No hay lotes registrados." columnas={[
              { titulo: "Lote", celda: x => <><strong>{x.codigoLote}</strong><br /><small>{x.producto}</small></> },
              { titulo: "Elaborado", celda: x => fecha(x.fechaElaboracion) },
              { titulo: "Vence", celda: x => <>{fecha(x.fechaVencimiento)}{x.vencido ? <> {estado("vencido")}</> : x.proximoAVencer ? <> {estado("pendiente")}</> : null}</> },
              { titulo: "Disponible", celda: x => numero(x.disponible), numero: true },
              { titulo: "Reservado", celda: x => numero(x.reservado), numero: true },
              { titulo: "No apto", celda: x => numero(x.noApta), numero: true },
            ]} />
          : p === "Existencias" ? <TablaLibre ruta="inventario/existencias" vacio="No hay existencias registradas." />
          : <TablaLibre ruta="inventario/movimientos" vacio="No hay movimientos registrados." />}
      </Pestanas>
    </section>
  );
}

function Alertas({ permisos }: { permisos: string[] }) {
  const enviar = useEnviar();
  const { filas, cargando, error, recargar } = useLista<Alerta>("alertas");
  const [mensaje, setMensaje] = useState("");
  const atender = permisos.includes("alertas.atender");
  async function hacer(accion: () => Promise<unknown>, ok: string) {
    setMensaje("");
    try { await accion(); setMensaje(ok); recargar(); } catch (e) { setMensaje(e instanceof Error ? e.message : "No se pudo completar."); }
  }
  return (
    <section className={base.surface}>
      <Estado cargando={cargando} error={error} recargar={recargar} />
      {mensaje && <p className={base.success} role="status">{mensaje}</p>}
      {!cargando && !error && <Tabla filas={filas} clave={x => x.alertaId} vacio="No hay alertas. Todo en orden."
        accion={atender && <Boton tipo="principal" onClick={() => hacer(() => enviar("POST", "alertas/generar"), "Se revisaron el stock mínimo y los vencimientos.")}>Revisar ahora</Boton>}
        columnas={[
          { titulo: "Alerta", celda: x => <><strong>{x.tipo}</strong><br /><small>{x.mensaje ?? x.descripcion}</small></> },
          { titulo: "Fecha", celda: x => fechaHora(x.fecha ?? x.fechaGeneracion ?? "") },
          { titulo: "Estado", celda: x => estado(x.estado) },
          ...(atender ? [{ titulo: "", celda: (x: Alerta) => x.estado !== "atendida" && <Boton onClick={() => {
            const observacion = window.prompt("¿Qué se hizo para resolverla?");
            if (observacion) void hacer(() => enviar("POST", `alertas/${x.alertaId}/atender`, { observacion }), "Alerta atendida.");
          }}>Atender</Boton> }] : []),
        ]} />}
    </section>
  );
}

function Compras() {
  return (
    <section className={base.surface}>
      <ModuloLista<Compra> ruta="compras" clave={x => x.pedidoCompraId ?? x.pedidoId ?? 0} buscar={x => `${x.proveedor ?? ""} ${x.estado}`}
        vacio="Todavía no hay compras registradas." columnas={[
          { titulo: "N.º", celda: x => x.pedidoCompraId ?? x.pedidoId },
          { titulo: "Proveedor", celda: x => x.proveedor ?? "—" },
          { titulo: "Fecha", celda: x => fecha(x.fechaPedido) },
          { titulo: "Total", celda: x => (x.total === undefined ? "—" : moneda(x.total)), numero: true },
          { titulo: "Estado", celda: x => estado(x.estado) },
        ]} />
    </section>
  );
}

function Produccion() {
  return (
    <section className={base.surface}>
      <ModuloLista<Orden> ruta="produccion/ordenes" clave={x => x.ordenId} buscar={x => `${x.ordenId} ${x.producto}`}
        vacio="Todavía no hay órdenes de producción." columnas={[
          { titulo: "N.º", celda: x => <strong>{x.ordenId}</strong> },
          { titulo: "Producto", celda: x => x.producto },
          { titulo: "Creada", celda: x => fechaHora(x.fechaCreacion) },
          { titulo: "Cantidad", celda: x => numero(x.cantidadPlanificada), numero: true },
          { titulo: "Lotes", celda: x => x.cantidadLotes, numero: true },
          { titulo: "Estado", celda: x => estado(x.estado) },
        ]} />
    </section>
  );
}

function Auditoria() {
  return (
    <section className={base.surface}>
      <ModuloLista<Auditoria> ruta="auditoria" clave={x => x.auditoriaId} buscar={x => `${x.entidad} ${x.operacion} ${x.registroId}`}
        vacio="No hay registros." columnas={[
          { titulo: "Fecha", celda: x => fechaHora(x.fechaHora) },
          { titulo: "Quién", celda: x => (x.empleadoId ? `Empleado ${x.empleadoId}` : x.clienteId ? `Cliente ${x.clienteId}` : "Sistema") },
          { titulo: "Qué", celda: x => `${x.entidad} ${x.registroId}` },
          { titulo: "Operación", celda: x => ({ INSERT: "Creó", UPDATE: "Cambió", DELETE: "Eliminó" })[x.operacion] ?? x.operacion },
        ]} />
    </section>
  );
}

/* ---------- Tablas y reportes con columnas automáticas ---------- */

// Títulos legibles a partir de los nombres de la API: "costoEnvio" → "Costo envío".
const tildes: Record<string, string> = { envio: "envío", produccion: "producción", categoria: "categoría", ubicacion: "ubicación", codigo: "código",
  numero: "número", fisicas: "físicas", razon: "razón", pagina: "página", minimo: "mínimo", periodo: "período", devolucion: "devolución",
  reposicion: "reposición", vencimiento: "vencimiento", elaboracion: "elaboración", recepcion: "recepción", accion: "acción", operacion: "operación" };
const titulo = (clave: string) => {
  const texto = clave.replace(/([A-Z])/g, " $1").toLowerCase().split(" ").map(p => tildes[p] ?? p).join(" ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
const esDinero = (clave: string) => /importe|total|costo|precio|monto|saldo|deuda|pagado|reembolsado|descuento|ganancia/i.test(clave);
const valor = (clave: string, v: unknown): ReactNode =>
  v === null || v === undefined ? "—" : typeof v === "boolean" ? si(v) : typeof v === "number" ? (esDinero(clave) ? moneda(v) : numero(v)) :
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) ? fechaHora(v) : typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? fecha(v) :
  Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v);

function TablaObjetos({ filas, vacio }: { filas: Record<string, unknown>[]; vacio?: string }) {
  const claves = [...new Set(filas.flatMap(f => Object.keys(f)))].filter(k => !/Id$/.test(k) || k === "loteId").slice(0, 9);
  const columnas: Columna<Record<string, unknown>>[] = claves.map(k => ({ titulo: titulo(k), celda: f => valor(k, f[k]), numero: typeof filas[0]?.[k] === "number" }));
  return <Tabla filas={filas} columnas={columnas} clave={f => JSON.stringify(f)} vacio={vacio} buscar={f => Object.values(f).join(" ")} />;
}

function TablaLibre({ ruta, vacio }: { ruta: string; vacio: string }) {
  const { filas, cargando, error, recargar } = useLista<Record<string, unknown>>(ruta);
  return <><Estado cargando={cargando} error={error} recargar={recargar} />{!cargando && !error && <TablaObjetos filas={filas} vacio={vacio} />}</>;
}

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
const reportes = [
  ["ventas", "Ventas", "RF77"], ["produccion", "Producción y costos", "RF78"], ["inventario", "Inventario", "RF79"],
  ["reparto", "Reparto", "RF80"], ["cobranza", "Cuentas por cobrar", "RF81"], ["activos", "Envases prestados", "RF82"],
  ["promociones", "Promociones", "RF83"], ["vencimientos", "Vencimientos", "RF84"], ["movimientos", "Movimientos", "RF85"],
  ["compras", "Compras", "RF86"], ["mas-vendidos", "Más vendidos", "RF87"], ["cancelaciones", "Cancelaciones y reembolsos", "RF88"],
] as const;

function Reportes() {
  const [tipo, setTipo] = useState<string>("ventas");
  const [desde, setDesde] = useState(`${hoy().slice(0, 4)}-01-01`);
  const [hasta, setHasta] = useState(hoy());
  const filtros = new URLSearchParams(tipo === "inventario" || tipo === "activos" ? {} : tipo === "vencimientos" ? { dias: "30" } :
    tipo === "cobranza" ? { hasta } : tipo === "mas-vendidos" ? { desde, hasta, ordenarPor: "unidades", limite: "20" } : { desde, hasta });
  const ruta = `reportes/${tipo}${filtros.size ? `?${filtros}` : ""}`;
  const nombre = reportes.find(r => r[0] === tipo)?.[1] ?? tipo;
  return (
    <section className={base.surface} data-imprimir>
      <div className={base.row} style={{ flexWrap: "wrap", gap: 12 }}>
        <label>Reporte <select value={tipo} onChange={e => setTipo(e.target.value)}>{reportes.map(([id, n, rf]) => <option key={id} value={id}>{n} ({rf})</option>)}</select></label>
        <label>Desde <input type="date" value={desde} onChange={e => setDesde(e.target.value)} /></label>
        <label>Hasta <input type="date" value={hasta} onChange={e => setHasta(e.target.value)} /></label>
        <Boton onClick={() => window.print()}>Imprimir o guardar PDF</Boton>
      </div>
      <ContenidoReporte key={ruta} ruta={ruta} nombre={nombre} />
    </section>
  );
}

function ContenidoReporte({ ruta, nombre }: { ruta: string; nombre: string }) {
  const { datos, cargando, error, recargar } = useConsulta<Record<string, unknown> | null>(ruta, null);
  if (!datos) return <Estado cargando={cargando} error={error} recargar={recargar} />;
  const resumen = Object.entries(datos).filter(([, v]) => typeof v === "number");
  const listas = Object.entries(datos).filter(([, v]) => Array.isArray(v)) as [string, Record<string, unknown>[]][];
  return (
    <>
      {resumen.length > 0 && <Detalles datos={resumen.map(([k, v]) => [titulo(k), valor(k, v)] as const)} />}
      {listas.map(([k, filas]) => (
        <div key={k}>
          <div className={base.row}><h3>{titulo(k)}</h3>{filas.length > 0 && <Boton onClick={() => {
            const claves = Object.keys(filas[0]);
            descargarExcel(`${nombre} - ${titulo(k)}`, { columnas: claves.map(titulo), filas: filas.map(f => claves.map(c => { const v = f[c]; return typeof v === "number" ? v : v == null ? "" : String(v); })) });
          }}>Descargar Excel</Boton>}</div>
          <TablaObjetos filas={filas} vacio="Sin datos en este período." />
        </div>
      ))}
    </>
  );
}

/** Indicadores del inicio (RF90). */
export function Indicadores() {
  const { datos } = useConsulta<Record<string, unknown> | null>("panel", null);
  if (!datos) return null;
  const tarjetas: [string, string][] = [
    ["Vendido hoy", moneda(Number(datos.importeVentas ?? 0))], ["Pedidos pendientes", String(datos.pedidosPendientes ?? 0)],
    ["Entregas en curso", String(datos.entregasEnCurso ?? 0)], ["Por cobrar", moneda(Number(datos.cuentasPorCobrar ?? 0))],
    ["Reembolsos pendientes", String(datos.reembolsosPendientes ?? 0)], ["Alertas activas", String(datos.alertasActivas ?? 0)],
  ];
  return <section className={base.surface}><h2>Hoy</h2><Detalles datos={tarjetas} /></section>;
}

/** Dibuja la sección elegida. */
export function SeccionApi({ id, permisos }: { id: string; permisos: string[] }) {
  switch (id) {
    case "ventas": return <Ventas />;
    case "promociones": return <Promociones permisos={permisos} />;
    case "prestamos": return <Prestamos permisos={permisos} />;
    case "catalogo": return <Catalogo permisos={permisos} />;
    case "inventario": return <Inventario />;
    case "almacenes": return <ModuloCrud config={almacenes} permisos={permisos} />;
    case "alertas": return <Alertas permisos={permisos} />;
    case "proveedores": return <ModuloCrud config={proveedores} permisos={permisos} />;
    case "insumos": return <Insumos permisos={permisos} />;
    case "compras": return <Compras />;
    case "produccion": return <Produccion />;
    case "reportes": return <Reportes />;
    case "auditoria": return <Auditoria />;
    default: return null;
  }
}
