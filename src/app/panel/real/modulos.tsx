"use client";
import { useState, type ReactNode } from "react";
import { mensajeError } from "@/lib/personal";
import type { Grupo } from "../gestion/marco-panel";
import { useApiPersonal } from "../acceso-api";
import Dialogo from "../dialogo";
import useConsulta from "../use-consulta";
import { Area, Boton, Detalles, Formulario, Lista, Numero, Tabla, Texto, activoInactivo, type Columna, type Opcion } from "../gestion/ui";
import { fecha, fechaHora, moneda, numero } from "../gestion/textos";
import { descargarExcel } from "../gestion/excel";
import { Foto, esImagenValida } from "../gestion/imagen";
import base from "../centro.module.css";
import s from "../gestion/gestion.module.css";
import { CampoCombo, CampoImagen, Estado, ModuloCrud, ModuloLista, estado, useEnviar, useLista, useOpciones, type ConfigCrud } from "./recurso";
import { ComprasReal, InventarioReal, ProduccionReal } from "./operacion";
import { PrestamosReal, VentasReal } from "./comercial";
import { RepartoReal, VehiculosReal, ZonasReal } from "./logistica";

/** Secciones conectadas a la API de Render. El menú solo muestra las que permite el rol. */
export const gruposApi: Grupo[] = [
  { nombre: "Ventas", modulos: [
    { id: "ventas", titulo: "Ventas", permiso: "ventas.leer", detalle: "Ventas, cobros, pagos QR y reembolsos." },
    { id: "promociones", titulo: "Promociones", permiso: "promociones.leer", detalle: "Descuentos con vigencia y productos." },
    { id: "prestamos", titulo: "Préstamos de envases", permiso: "activos.leer", detalle: "Botellones y dispensers prestados." },
  ] },
  { nombre: "Catálogo y stock", modulos: [
    { id: "catalogo", titulo: "Catálogo", permiso: "productos.leer", detalle: "Productos, precios y formatos de venta." },
    { id: "inventario", titulo: "Inventario", permiso: "inventario.leer", detalle: "Lotes, existencias, ajustes y movimientos." },
    { id: "almacenes", titulo: "Almacenes", permiso: "almacenes.leer", detalle: "Lugares donde se guarda el stock." },
    { id: "alertas", titulo: "Alertas", permiso: "alertas.leer", detalle: "Stock mínimo y vencimientos." },
  ] },
  { nombre: "Compras y producción", modulos: [
    { id: "proveedores", titulo: "Proveedores", permiso: "proveedores.leer", detalle: "Empresas que venden insumos." },
    { id: "insumos", titulo: "Insumos", permiso: "insumos.leer", detalle: "Materiales para producir." },
    { id: "compras", titulo: "Compras", permiso: "compras.leer", detalle: "Órdenes de compra y recepciones." },
    { id: "produccion", titulo: "Producción", permiso: "produccion.leer", detalle: "Órdenes de producción, recetas y lotes." },
  ] },
  { nombre: "Reparto", modulos: [
    { id: "zonas", titulo: "Zonas y tarifas", permiso: "logistica.leer", detalle: "Cobertura GeoJSON y tarifas de envío." },
    { id: "vehiculos", titulo: "Vehículos y repartidores", permiso: "logistica.leer", detalle: "Flota, repartidores y asignaciones." },
    { id: "reparto", titulo: "Recorridos y entregas", permiso: ["logistica.leer", "logistica.gestionar", "reparto.ejecutar", "pedidos.gestionar"], detalle: "Recorridos, carga, entregas y pedidos." },
  ] },
  { nombre: "Control", modulos: [
    { id: "reportes", titulo: "Reportes", permiso: "reportes.leer", detalle: "Ventas, inventario, cobranza y más." },
    { id: "auditoria", titulo: "Auditoría", permiso: "auditoria.leer", detalle: "Quién cambió qué y cuándo." },
  ] },
];

/* ---------- Tipos de la API ---------- */
type Producto = {
  productoId: number;
  nombre: string;
  descripcion?: string | null;
  categoria: string;
  presentacion: string;
  unidadVenta?: string | null;
  pesoUnitario?: number;
  precio: number;
  nivelMinimo?: number;
  sujetoVencimiento?: boolean;
  plazoAlertaVencimiento?: number | null;
  esRetornable?: boolean;
  imagenUrl?: string | null;
  estado: string;
  disponible: number;
  bajoMinimo: boolean;
  cantidadFormatos: number;
};
type Formato = { formatoId: number; nombre: string; unidadesPorPaquete: number; pesoPaquete: number; precioPaquete: number; estado: string; disponible: number };
type Proveedor = { proveedorId: number; razonSocial: string; nit: string; nombreContacto: string; correo: string; telefonos: string[]; estado: string };
type Almacen = { almacenamientoId: number; nombre: string; tipo: string; descripcion: string; capacidad: number | null; estado: string };
type Insumo = { insumoId: number; nombre: string; unidadMedida: string; nivelMinimo: number; imagenUrl?: string | null; estado: string; existencia?: number; existenciaTotal?: number; bajoMinimo?: boolean };
type Promocion = { promocionId: number; nombre: string; tipoDescuento: string; valorDescuento: number; fechaInicio: string; fechaFin: string; combinable: boolean; estado: string };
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

/* ---------- Pantallas ---------- */

const CATEGORIAS_BASE = [
  "Agua de mesa",
  "Agua saborizada",
  "Equipos y dispensadores",
  "Hielo",
  "Pulpas de fruta",
] as const;

const PRESENTACIONES_BASE = [
  "Pack de 6 unidades",
  "Pack de 6 · tapa normal",
  "Pack de 6 · tapa sport",
  "Pack de 4 · recargables",
  "Unidad · no retornable",
  "Envase nuevo + contenido",
  "Recarga · botellón retornable",
  "Bolsa 5 kg",
  "Bolsa de 1,5 kg",
  "Bolsa de 1,2 kg",
  "Pulpa congelada · 200 g",
  "Base + botellón de 20 litros",
  "Base dispensadora · sin botellón",
] as const;

const UNIDADES_VENTA_BASE: readonly Opcion[] = [
  ["unidad", "Unidad"],
  ["paquete", "Paquete"],
  ["pack", "Pack"],
  ["bolsa", "Bolsa"],
  ["botellon", "Botellón"],
  ["caja", "Caja"],
];

function Catalogo({ permisos }: { permisos: string[] }) {
  const api = useApiPersonal();
  const { filas, cargando, error, recargar } = useLista<Producto>("productos");
  const catQ = useConsulta<string[]>("productos/categorias", []);
  const [formatos, setFormatos] = useState<Producto | null>(null);
  const [modal, setModal] = useState<null | { modo: "crear" } | { modo: "editar"; producto: Producto }>(null);
  const [abriendo, setAbriendo] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");
  const [errAbrir, setErrAbrir] = useState("");

  const puedeCrear = permisos.includes("productos.crear");
  const puedeEditar = permisos.includes("productos.actualizar");
  const puedeVerFormatos = permisos.includes("formatos.leer");
  const puedeCrearFormato = permisos.includes("formatos.crear");

  const categoriasApi = Array.isArray(catQ.datos) ? catQ.datos : [];
  const categoriasDisponibles = [...new Set([...CATEGORIAS_BASE, ...categoriasApi, ...filas.map(f => f.categoria)].map(c => c.trim()).filter(Boolean))];
  const filtroCategorias: Opcion[] = categoriasDisponibles.map(c => [c, c] as const);

  async function abrirEdicion(fila: Producto) {
    setErrAbrir("");
    setAviso("");
    setAbriendo(fila.productoId);
    try {
      const detalle = await api<Producto>(`productos/${fila.productoId}`);
      setModal({ modo: "editar", producto: detalle });
    } catch (e) {
      setErrAbrir(mensajeError(e));
    } finally {
      setAbriendo(null);
    }
  }

  return (
    <>
      <section className={base.surface}>
        <Estado cargando={cargando} error={error} recargar={recargar} />
        {errAbrir && <p className={base.error} role="alert">{errAbrir}</p>}
        {aviso && <p className={base.success} role="status">{aviso}</p>}
        {!cargando && !error && (
          <Tabla
            filas={filas}
            clave={x => x.productoId}
            buscar={x => `${x.nombre} ${x.categoria} ${x.presentacion}`}
            placeholder="Buscar producto, categoría o presentación"
            vacio="Todavía no hay productos registrados."
            filtros={[
              { titulo: "Categoría", opciones: filtroCategorias, cumple: (p, v) => p.categoria === v },
              { titulo: "Estado", opciones: activoInactivo, cumple: (p, v) => p.estado === v },
            ]}
            accion={puedeCrear && (
              <Boton tipo="principal" onClick={() => setModal({ modo: "crear" })}>
                + Agregar producto
              </Boton>
            )}
            columnas={[
              {
                titulo: "Producto",
                celda: x => (
                  <div className={s.conFoto}>
                    {esImagenValida(x.imagenUrl) && <Foto src={x.imagenUrl} alt={x.nombre} lado={44} />}
                    <span><strong>{x.nombre}</strong><br /><small>{x.presentacion}</small></span>
                  </div>
                ),
              },
              { titulo: "Categoría", celda: x => x.categoria },
              { titulo: "Precio", celda: x => moneda(x.precio), numero: true },
              {
                titulo: "Disponible",
                celda: x => (
                  <>
                    {numero(x.disponible)}
                    {x.bajoMinimo && <><br /><small data-bajo>Bajo el mínimo</small></>}
                    {x.cantidadFormatos === 0 && <><br /><small data-bajo>Sin formato de venta</small></>}
                  </>
                ),
                numero: true,
              },
              { titulo: "Estado", celda: x => estado(x.estado) },
              {
                titulo: "",
                celda: x => (
                  <span style={{ display: "flex", gap: 6, justifyContent: "end" }}>
                    {puedeVerFormatos && <Boton onClick={() => setFormatos(x)}>Formatos ({x.cantidadFormatos})</Boton>}
                    {puedeEditar && (
                      <Boton disabled={abriendo !== null} onClick={() => void abrirEdicion(x)}>
                        {abriendo === x.productoId ? "Abriendo…" : "Editar"}
                      </Boton>
                    )}
                  </span>
                ),
              },
            ]}
          />
        )}
      </section>

      {modal && (
        <ModalProducto
          modo={modal.modo}
          producto={modal.modo === "editar" ? modal.producto : null}
          categorias={categoriasDisponibles}
          puedeCrearFormato={puedeCrearFormato}
          cerrar={() => setModal(null)}
          guardado={msg => {
            setModal(null);
            setAviso(msg);
            recargar();
            catQ.recargar();
          }}
        />
      )}

      {formatos && (
        <Dialogo titulo={`Formatos de ${formatos.nombre}`} cerrar={() => setFormatos(null)}>
          <Formatos producto={formatos} permisos={permisos} />
        </Dialogo>
      )}
    </>
  );
}

function ModalProducto({
  modo, producto: p, categorias, puedeCrearFormato, cerrar, guardado,
}: {
  modo: "crear" | "editar";
  producto: Producto | null;
  categorias: string[];
  puedeCrearFormato: boolean;
  cerrar: () => void;
  guardado: (msg: string) => void;
}) {
  const enviar = useEnviar();
  const [vence, setVence] = useState(modo === "crear" ? true : Boolean(p?.sujetoVencimiento));
  const [crearFormato, setCrearFormato] = useState(modo === "crear" && puedeCrearFormato);
  const [subiendoImg, setSubiendoImg] = useState(false);

  const unidadActual = p?.unidadVenta?.trim() || "unidad";
  const opcionesUnidad: Opcion[] = UNIDADES_VENTA_BASE.some(([k]) => k === unidadActual)
    ? [...UNIDADES_VENTA_BASE]
    : [...UNIDADES_VENTA_BASE, [unidadActual, unidadActual] as const];

  return (
    <Dialogo titulo={modo === "crear" ? "Agregar producto" : `Editar ${p?.nombre ?? "producto"}`} cerrar={cerrar}>
      <Formulario
        boton={modo === "crear" ? "Agregar producto" : "Guardar cambios"}
        cancelar={cerrar}
        bloqueado={subiendoImg}
        textoBloqueado="Subiendo imagen…"
        guardar={async v => {
          const presentacion = v.texto("presentacion");
          const pesoUnitario = v.numero("pesoUnitario");
          const precio = v.numero("precio");
          const cuerpo: Record<string, unknown> = {
            nombre: v.texto("nombre"),
            categoria: v.texto("categoria"),
            presentacion,
            descripcion: v.texto("descripcion") || null,
            unidadVenta: v.opcion("unidadVenta"),
            precio,
            pesoUnitario,
            nivelMinimo: v.numero("nivelMinimo"),
            imagenUrl: v.texto("imagenUrl") || null,
            sujetoVencimiento: vence,
            plazoAlertaVencimiento: vence ? (v.texto("plazoAlertaVencimiento") === "" ? 30 : v.numero("plazoAlertaVencimiento")) : null,
            esRetornable: v.marcado("esRetornable"),
            ...(modo === "editar" ? { estado: v.opcion("estado") } : {}),
          };

          if (modo === "crear") {
            const creado = await enviar<{ productoId?: number }>("POST", "productos", cuerpo);
            const nuevoId = creado?.productoId;
            if (crearFormato && puedeCrearFormato && nuevoId) {
              const unidades = Math.max(1, v.numero("unidadesPorPaquete") || 1);
              try {
                await enviar("POST", `productos/${nuevoId}/formatos`, {
                  nombre: presentacion || "Presentación estándar",
                  unidadesPorPaquete: unidades,
                  pesoPaquete: Number(((pesoUnitario || 1) * unidades).toFixed(3)),
                  precioPaquete: precio,
                });
                guardado("Producto y formato inicial registrados correctamente.");
                return;
              } catch {
                guardado("Producto creado. Crea su formato de venta desde el botón Formatos.");
                return;
              }
            }
            guardado("Producto registrado correctamente.");
          } else if (p) {
            await enviar("PUT", `productos/${p.productoId}`, cuerpo);
            guardado("Cambios del producto guardados.");
          }
        }}
      >
        <Texto titulo="Nombre del producto" nombre="nombre" valor={p?.nombre ?? ""} placeholder="Ej. Botella de agua con gas 2 L" required />
        <CampoCombo
          titulo="Categoría"
          nombre="categoria"
          valor={p?.categoria ?? categorias[0] ?? "Agua de mesa"}
          opciones={categorias}
          placeholder="Ej. Agua con gas"
        />
        <CampoCombo
          titulo="Presentación"
          nombre="presentacion"
          valor={p?.presentacion ?? ""}
          opciones={PRESENTACIONES_BASE}
          placeholder="Ej. Pack de 6 unidades · 2 L"
        />
        <Lista titulo="Se vende por" nombre="unidadVenta" valor={unidadActual} opciones={opcionesUnidad} />
        <Numero titulo="Precio (Bs)" nombre="precio" valor={p?.precio ?? ""} decimales placeholder="Ej. 15.00" />
        <Numero titulo="Peso unitario (kg)" nombre="pesoUnitario" valor={p?.pesoUnitario ?? 1} decimales />
        <Numero titulo="Stock mínimo" nombre="nivelMinimo" valor={p?.nivelMinimo ?? 10} ayuda="Genera alerta cuando el stock baje de este límite." />
        {modo === "editar" && (
          <Lista titulo="Estado" nombre="estado" valor={p?.estado ?? "activo"} opciones={activoInactivo} />
        )}
        <Area titulo="Descripción (opcional)" nombre="descripcion" valor={p?.descripcion ?? ""} />
        <fieldset className={s.opciones}>
          <legend>Características</legend>
          <label>
            <input type="checkbox" checked={vence} onChange={e => setVence(e.target.checked)} />
            Tiene fecha de vencimiento
          </label>
          <label>
            <input type="checkbox" name="esRetornable" defaultChecked={Boolean(p?.esRetornable)} />
            Usa envase retornable
          </label>
        </fieldset>
        {vence && (
          <Numero
            titulo="Avisar antes de vencer (días)"
            nombre="plazoAlertaVencimiento"
            valor={p?.plazoAlertaVencimiento ?? 30}
            min={1}
          />
        )}
        {modo === "crear" && puedeCrearFormato && (
          <>
            <fieldset className={s.opciones}>
              <legend>Formato para la tienda en línea</legend>
              <label>
                <input type="checkbox" checked={crearFormato} onChange={e => setCrearFormato(e.target.checked)} />
                Crear formato inicial automáticamente (necesario para vender en tienda)
              </label>
            </fieldset>
            {crearFormato && (
              <Numero
                titulo="Unidades por paquete del formato"
                nombre="unidadesPorPaquete"
                valor={1}
                min={1}
                ayuda="Ej. 1 para venta por unidad/botellón o 6 para un pack de 6."
              />
            )}
          </>
        )}
        <CampoImagen
          c={{
            n: "imagenUrl",
            t: "Imagen del producto",
            tipo: "imagen",
            categoriaImagen: "productos",
            opcional: true,
            ayuda: "Sube una foto desde tu PC o celular (JPG, PNG o WebP, máx. 5 MB), pega una URL o elige del catálogo oficial.",
          }}
          valorInicial={p?.imagenUrl ?? ""}
          onSubiendo={setSubiendoImg}
        />
      </Formulario>
    </Dialogo>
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
      { titulo: "Insumo", celda: x => (
        <div className={s.conFoto}>
          {esImagenValida(x.imagenUrl) && <Foto src={x.imagenUrl} alt={x.nombre} lado={40} />}
          <strong>{x.nombre}</strong>
        </div>
      ) },
      { titulo: "Existencia", celda: x => `${numero(x.existenciaTotal ?? x.existencia ?? 0)} ${x.unidadMedida}`, numero: true },
      { titulo: "Mínimo", celda: x => numero(x.nivelMinimo), numero: true },
      { titulo: "Estado", celda: x => x.bajoMinimo ? estado("pendiente") : estado(x.estado) },
    ],
    campos: [
      { n: "nombre", t: "Nombre" }, { n: "descripcion", t: "Descripción", opcional: true },
      { n: "unidadMedida", t: "Unidad de medida", tipo: "combo", sugerencias: ["unidad", "litro", "kg", "gramo", "paquete", "caja", "bolsa", "metro"], ayuda: "Elige una unidad o escribe otra." },
      { n: "nivelMinimo", t: "Stock mínimo", tipo: "decimal" },
      { n: "imagenUrl", t: "Imagen del insumo", tipo: "imagen", categoriaImagen: "insumos", opcional: true, ayuda: "Sube una foto JPG, PNG o WebP (máx. 5 MB) o pega una URL." },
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
    case "ventas": return <VentasReal permisos={permisos} />;
    case "promociones": return <Promociones permisos={permisos} />;
    case "prestamos": return <PrestamosReal permisos={permisos} />;
    case "catalogo": return <Catalogo permisos={permisos} />;
    case "inventario": return <InventarioReal permisos={permisos} />;
    case "almacenes": return <ModuloCrud config={almacenes} permisos={permisos} />;
    case "alertas": return <Alertas permisos={permisos} />;
    case "proveedores": return <ModuloCrud config={proveedores} permisos={permisos} />;
    case "insumos": return <Insumos permisos={permisos} />;
    case "compras": return <ComprasReal permisos={permisos} />;
    case "produccion": return <ProduccionReal permisos={permisos} />;
    case "zonas": return <ZonasReal permisos={permisos} />;
    case "vehiculos": return <VehiculosReal permisos={permisos} />;
    case "reparto": return <RepartoReal permisos={permisos} />;
    case "reportes": return <Reportes />;
    case "auditoria": return <Auditoria />;
    default: return null;
  }
}
