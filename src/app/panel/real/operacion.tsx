"use client";
import { useEffect, useState } from "react";
import { mensajeError } from "@/lib/personal";
import { useApiPersonal } from "../acceso-api";
import Dialogo from "../dialogo";
import useConsulta from "../use-consulta";
import {
  Area, Boton, Campo, Confirmar, Detalles, EditorLineas, Formulario,
  Lista, Numero, Pestanas, Seccion, Tabla, Texto,
  type LineaEditable, type Opcion,
} from "../gestion/ui";
import { fecha, fechaHora, moneda, numero } from "../gestion/textos";
import base from "../centro.module.css";
import s from "../gestion/gestion.module.css";
import { Estado, ModuloLista, estado, useEnviar, useLista, useOpciones } from "./recurso";

type Compra = {
  pedidoCompraId?: number;
  pedidoId?: number;
  proveedor?: string;
  proveedorId?: number;
  fechaPedido: string;
  fechaRecepcionEsperada?: string | null;
  estado: string;
  total?: number;
  observaciones?: string | null;
};

type CompraLinea = {
  insumoId: number;
  insumo?: string;
  nombre?: string;
  cantidad: number;
  costoUnitario: number;
  cantidadRecibida?: number;
  recibida?: number;
  cantidadPendiente?: number;
};

type CompraDetalle = Compra & { lineas?: CompraLinea[] };
type Recepcion = { fecha?: string; fechaRecepcion?: string; observaciones?: string | null };
type Proveedor = { proveedorId: number; razonSocial: string };
type Insumo = { insumoId: number; nombre: string; unidadMedida: string };
type Almacen = { almacenamientoId: number; nombre: string };
type Producto = { productoId: number; nombre: string };
type Formato = { formatoId: number; nombre: string };
type Orden = { ordenId: number; productoId?: number; producto: string; fechaCreacion: string; cantidadPlanificada: number; estado: string; cantidadLotes: number; observaciones?: string | null; costoTotal?: number };
type Lote = { loteId: number; codigoLote: string; producto: string; fechaElaboracion: string; fechaVencimiento: string | null; disponible: number; reservado: number; noApta: number; vencido: boolean; proximoAVencer: boolean; estado: string };
type Existencia = { loteId: number; formatoId: number; almacenamientoId: number; producto?: string; formato?: string; almacen?: string; codigoLote?: string; disponible?: number; cantidad?: number; reservado?: number };

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });

/* ---------- Compras y recepciones ---------- */

export function ComprasReal({ permisos }: { permisos: string[] }) {
  const { filas, cargando, error, recargar } = useLista<Compra>("compras");
  const enviar = useEnviar();
  const proveedores = useOpciones<Proveedor>("proveedores", x => x.proveedorId, x => x.razonSocial);
  const insumosLista = useLista<Insumo>("insumos").filas;
  const almacenes = useOpciones<Almacen>("almacenes", x => x.almacenamientoId, x => x.nombre);
  const [crear, setCrear] = useState(false);
  const [detalleId, setDetalleId] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");
  const [lineas, setLineas] = useState<LineaEditable[]>([{ id: "", cantidad: "", costo: "" }]);
  const opcionesInsumo: Opcion[] = insumosLista.map(i => [i.insumoId, `${i.nombre} (${i.unidadMedida})`]);

  return (
    <section className={base.surface}>
      <Estado cargando={cargando} error={error} recargar={recargar} />
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      {!cargando && !error && (
        <Tabla
          filas={filas}
          clave={x => x.pedidoCompraId ?? x.pedidoId ?? 0}
          buscar={x => `${x.pedidoCompraId ?? x.pedidoId ?? ""} ${x.proveedor ?? ""} ${x.estado}`}
          vacio="Todavía no hay compras registradas."
          accion={permisos.includes("compras.crear") && (
            <Boton tipo="principal" onClick={() => { setLineas([{ id: "", cantidad: "", costo: "" }]); setCrear(true); }}>
              + Nueva compra
            </Boton>
          )}
          columnas={[
            { titulo: "N.º", celda: x => <strong>#{x.pedidoCompraId ?? x.pedidoId}</strong> },
            { titulo: "Proveedor", celda: x => x.proveedor ?? `#${x.proveedorId ?? "—"}` },
            { titulo: "Fecha", celda: x => fecha(x.fechaPedido) },
            { titulo: "Total", celda: x => (x.total === undefined ? "—" : moneda(x.total)), numero: true },
            { titulo: "Estado", celda: x => estado(x.estado) },
            {
              titulo: "",
              celda: x => (
                <Boton onClick={() => setDetalleId(x.pedidoCompraId ?? x.pedidoId ?? 0)}>
                  Ver / Recibir
                </Boton>
              ),
            },
          ]}
        />
      )}

      {crear && (
        <Dialogo titulo="Nueva orden de compra" cerrar={() => setCrear(false)}>
          <Formulario
            boton="Registrar compra"
            cancelar={() => setCrear(false)}
            guardar={async v => {
              const validas = lineas.filter(l => Number(l.id) > 0 && Number(l.cantidad) > 0);
              if (!validas.length) throw new Error("Agrega al menos un insumo con cantidad mayor a cero.");
              await enviar("POST", "compras", {
                proveedorId: Number(v.texto("proveedorId")),
                fechaPedido: v.texto("fechaPedido"),
                fechaRecepcionEsperada: v.texto("fechaRecepcionEsperada") || null,
                observaciones: v.texto("observaciones") || null,
                lineas: validas.map(l => ({
                  insumoId: Number(l.id),
                  cantidad: Number(l.cantidad),
                  costoUnitario: Number(l.costo || 0),
                })),
              });
              setCrear(false);
              setAviso("Orden de compra registrada.");
              recargar();
            }}
          >
            <Lista titulo="Proveedor" nombre="proveedorId" vacia="Elegir proveedor" opciones={proveedores} />
            <Texto titulo="Fecha de pedido" nombre="fechaPedido" type="date" valor={hoy()} required />
            <Texto titulo="Recepción esperada" nombre="fechaRecepcionEsperada" type="date" valor={hoy()} />
            <Area titulo="Observaciones" nombre="observaciones" />
            <EditorLineas opciones={opcionesInsumo} lineas={lineas} cambiar={setLineas} conCosto />
          </Formulario>
        </Dialogo>
      )}

      {detalleId !== null && (
        <DetalleCompra
          id={detalleId}
          almacenes={almacenes}
          puedeRecibir={permisos.includes("compras.recibir")}
          cerrar={() => setDetalleId(null)}
          listo={() => { setAviso("Recepción registrada."); recargar(); }}
        />
      )}
    </section>
  );
}

function DetalleCompra({
  id, almacenes, puedeRecibir, cerrar, listo,
}: {
  id: number; almacenes: Opcion[]; puedeRecibir: boolean; cerrar: () => void; listo: () => void;
}) {
  const enviar = useEnviar();
  const detalleQ = useConsulta<CompraDetalle | null>(`compras/${id}`, null);
  const recQ = useConsulta<Recepcion[] | { items: Recepcion[] }>(`compras/${id}/recepciones`, []);
  const [cantidades, setCantidades] = useState<Record<number, number>>({});
  const compra = detalleQ.datos;
  const recepciones = Array.isArray(recQ.datos) ? recQ.datos : recQ.datos?.items ?? [];
  const lineas = compra?.lineas ?? [];
  const pendientes = lineas.filter(l => (l.cantidadPendiente ?? (l.cantidad - (l.cantidadRecibida ?? l.recibida ?? 0))) > 0);

  return (
    <Dialogo titulo={`Compra #${id}`} cerrar={cerrar}>
      <Estado cargando={detalleQ.cargando} error={detalleQ.error} recargar={detalleQ.recargar} />
      {compra && (
        <>
          <Detalles
            datos={[
              ["Proveedor", compra.proveedor ?? `#${compra.proveedorId ?? "—"}`],
              ["Fecha", fecha(compra.fechaPedido)],
              ["Estado", estado(compra.estado)],
              ["Observaciones", compra.observaciones ?? "—"],
            ]}
          />
          <Seccion titulo="Insumos pedidos">
            <ul className={s.resumenLineas}>
              {lineas.map(l => {
                const recibida = l.cantidadRecibida ?? l.recibida ?? 0;
                return (
                  <li key={l.insumoId}>
                    <span>
                      <b>{l.insumo ?? l.nombre ?? `Insumo #${l.insumoId}`}</b>
                      <small>Recibido: {numero(recibida)} / {numero(l.cantidad)}</small>
                    </span>
                    <b>{moneda(l.costoUnitario)}</b>
                  </li>
                );
              })}
            </ul>
          </Seccion>
          {puedeRecibir && pendientes.length > 0 && (
            <Seccion titulo="Registrar recepción">
              <Formulario
                boton="Confirmar recepción"
                guardar={async v => {
                  const almId = Number(v.texto("almacenamientoId"));
                  const enviarLineas = pendientes
                    .map(l => {
                      const pend = l.cantidadPendiente ?? Math.max(0, l.cantidad - (l.cantidadRecibida ?? l.recibida ?? 0));
                      return { insumoId: l.insumoId, almacenamientoId: almId, cantidad: cantidades[l.insumoId] ?? pend };
                    })
                    .filter(l => l.cantidad > 0);
                  if (!enviarLineas.length) throw new Error("Indica al menos una cantidad mayor a cero.");
                  await enviar("POST", `compras/${id}/recepciones`, {
                    observaciones: v.texto("observaciones") || null,
                    lineas: enviarLineas,
                  });
                  listo();
                  detalleQ.recargar();
                  recQ.recargar();
                }}
              >
                <Lista titulo="Almacén destino" nombre="almacenamientoId" vacia="Elegir almacén" opciones={almacenes} />
                <Texto titulo="Observaciones" nombre="observaciones" />
                {pendientes.map(l => {
                  const pend = l.cantidadPendiente ?? Math.max(0, l.cantidad - (l.cantidadRecibida ?? l.recibida ?? 0));
                  return (
                    <Campo key={l.insumoId} titulo={`Recibir ${l.insumo ?? l.nombre ?? `#${l.insumoId}`} (pend. ${numero(pend)})`}>
                      <input
                        type="number"
                        min={0}
                        max={pend}
                        step="any"
                        value={cantidades[l.insumoId] ?? pend}
                        onChange={e => setCantidades({ ...cantidades, [l.insumoId]: Number(e.target.value) })}
                      />
                    </Campo>
                  );
                })}
              </Formulario>
            </Seccion>
          )}
          <Seccion titulo="Recepciones registradas">
            <ul className={s.resumenLineas}>
              {recepciones.map((r, i) => (
                <li key={i}><span>{fecha(r.fechaRecepcion ?? r.fecha)} · {r.observaciones ?? "Conforme"}</span></li>
              ))}
              {!recepciones.length && <li>Sin recepciones registradas.</li>}
            </ul>
          </Seccion>
        </>
      )}
      <footer><Boton onClick={cerrar}>Cerrar</Boton></footer>
    </Dialogo>
  );
}

/* ---------- Producción y recetas ---------- */

export function ProduccionReal({ permisos }: { permisos: string[] }) {
  return (
    <section className={base.surface}>
      <Pestanas opciones={["Órdenes de producción", "Recetas"]}>
        {activa => (activa === "Órdenes de producción" ? <OrdenesProduccion permisos={permisos} /> : <RecetasProducto permisos={permisos} />)}
      </Pestanas>
    </section>
  );
}

function OrdenesProduccion({ permisos }: { permisos: string[] }) {
  const { filas, cargando, error, recargar } = useLista<Orden>("produccion/ordenes");
  const enviar = useEnviar();
  const productos = useOpciones<Producto>("productos", x => x.productoId, x => x.nombre);
  const almacenes = useOpciones<Almacen>("almacenes", x => x.almacenamientoId, x => x.nombre);
  const insumos = useOpciones<Insumo>("insumos", x => x.insumoId, x => `${x.nombre} (${x.unidadMedida})`);
  const [crear, setCrear] = useState(false);
  const [ordenId, setOrdenId] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");

  return (
    <>
      <Estado cargando={cargando} error={error} recargar={recargar} />
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      {!cargando && !error && (
        <Tabla
          filas={filas}
          clave={x => x.ordenId}
          buscar={x => `${x.ordenId} ${x.producto} ${x.estado}`}
          vacio="Todavía no hay órdenes de producción."
          accion={permisos.includes("produccion.crear") && (
            <Boton tipo="principal" onClick={() => setCrear(true)}>+ Nueva orden</Boton>
          )}
          columnas={[
            { titulo: "N.º", celda: x => <strong>#{x.ordenId}</strong> },
            { titulo: "Producto", celda: x => x.producto },
            { titulo: "Creada", celda: x => fechaHora(x.fechaCreacion) },
            { titulo: "Cantidad", celda: x => numero(x.cantidadPlanificada), numero: true },
            { titulo: "Lotes", celda: x => x.cantidadLotes, numero: true },
            { titulo: "Estado", celda: x => estado(x.estado) },
            { titulo: "", celda: x => <Boton onClick={() => setOrdenId(x.ordenId)}>Gestionar</Boton> },
          ]}
        />
      )}

      {crear && (
        <CrearOrdenModal
          productos={productos}
          cerrar={() => setCrear(false)}
          guardar={async payload => {
            await enviar("POST", "produccion/ordenes", payload);
            setCrear(false);
            setAviso("Orden de producción creada.");
            recargar();
          }}
        />
      )}

      {ordenId !== null && (
        <DetalleOrden
          ordenId={ordenId}
          almacenes={almacenes}
          insumos={insumos}
          puedeEjecutar={permisos.includes("produccion.ejecutar")}
          cerrar={() => setOrdenId(null)}
          listo={msg => { setAviso(msg); recargar(); }}
        />
      )}
    </>
  );
}

function CrearOrdenModal({
  productos, cerrar, guardar,
}: {
  productos: Opcion[]; cerrar: () => void; guardar: (cuerpo: Record<string, unknown>) => Promise<void>;
}) {
  const api = useApiPersonal();
  const [prodId, setProdId] = useState<string>(productos[0] ? String(productos[0][0]) : "");
  const [cantidad, setCantidad] = useState(50);
  const [reqs, setReqs] = useState<{ insumoId: number; insumo?: string; nombre?: string; cantidadRequerida?: number; cantidad?: number }[]>([]);

  useEffect(() => {
    if (!prodId || cantidad <= 0) return;
    let activo = true;
    api<unknown>(`produccion/requerimientos?productoId=${prodId}&cantidad=${cantidad}`)
      .then(res => {
        if (!activo) return;
        const lista = Array.isArray(res) ? res : (res as { items?: unknown[]; insumos?: unknown[] })?.items ?? (res as { insumos?: unknown[] })?.insumos ?? [];
        setReqs(lista as typeof reqs);
      })
      .catch(() => { if (activo) setReqs([]); });
    return () => { activo = false; };
  }, [prodId, cantidad, api]);

  return (
    <Dialogo titulo="Nueva orden de producción" cerrar={cerrar}>
      <Formulario
        boton="Crear orden"
        cancelar={cerrar}
        guardar={async v => {
          await guardar({
            productoId: Number(prodId),
            cantidadPlanificada: cantidad,
            observaciones: v.texto("observaciones") || null,
          });
        }}
      >
        <Lista titulo="Producto" nombre="productoId" vacia="Elegir producto" valor={prodId} opciones={productos} onChange={e => setProdId(e.target.value)} />
        <Numero titulo="Cantidad planificada" nombre="cantidadPlanificada" valor={cantidad} min={1} onChange={e => setCantidad(Number(e.target.value) || 0)} />
        <Area titulo="Observaciones" nombre="observaciones" />
        {reqs.length > 0 && (
          <Seccion titulo="Insumos previstos">
            <ul className={s.resumenLineas}>
              {reqs.map((r, i) => (
                <li key={i}>
                  <span>{r.insumo ?? r.nombre ?? `Insumo #${r.insumoId}`}</span>
                  <b>{numero(r.cantidadRequerida ?? r.cantidad ?? 0)}</b>
                </li>
              ))}
            </ul>
          </Seccion>
        )}
      </Formulario>
    </Dialogo>
  );
}

function DetalleOrden({
  ordenId, almacenes, insumos, puedeEjecutar, cerrar, listo,
}: {
  ordenId: number; almacenes: Opcion[]; insumos: Opcion[]; puedeEjecutar: boolean; cerrar: () => void; listo: (m: string) => void;
}) {
  const api = useApiPersonal();
  const enviar = useEnviar();
  const ordenQ = useConsulta<Orden | null>(`produccion/ordenes/${ordenId}`, null);
  const orden = ordenQ.datos;
  const [formatos, setFormatos] = useState<Opcion[]>([]);
  const [errAccion, setErrAccion] = useState("");

  useEffect(() => {
    const pid = orden?.productoId;
    if (!pid) return;
    let activo = true;
    api<Formato[] | { items: Formato[] }>(`productos/${pid}/formatos`)
      .then(res => {
        if (!activo) return;
        const lista = Array.isArray(res) ? res : res?.items ?? [];
        setFormatos(lista.map(f => [f.formatoId, f.nombre]));
      })
      .catch(() => { if (activo) setFormatos([]); });
    return () => { activo = false; };
  }, [orden?.productoId, api]);

  return (
    <Dialogo titulo={`Orden de producción #${ordenId}`} cerrar={cerrar}>
      <Estado cargando={ordenQ.cargando} error={ordenQ.error} recargar={ordenQ.recargar} />
      {errAccion && <p className={base.error} role="alert">{errAccion}</p>}
      {orden && (
        <>
          <Detalles
            datos={[
              ["Producto", orden.producto],
              ["Planificada", numero(orden.cantidadPlanificada)],
              ["Estado", estado(orden.estado)],
              ["Costo total", moneda(orden.costoTotal ?? 0)],
              ["Observaciones", orden.observaciones ?? "—"],
            ]}
          />
          {puedeEjecutar && orden.estado === "planificada" && (
            <div className={base.actions}>
              <Boton
                tipo="principal"
                onClick={async () => {
                  setErrAccion("");
                  try {
                    await enviar("POST", `produccion/ordenes/${ordenId}/iniciar`);
                    listo("Orden de producción iniciada.");
                    ordenQ.recargar();
                  } catch (e) {
                    setErrAccion(mensajeError(e));
                  }
                }}
              >
                Iniciar producción
              </Boton>
            </div>
          )}

          {puedeEjecutar && orden.estado === "en_proceso" && (
            <>
              <Seccion titulo="Registrar consumo de insumos">
                <Formulario
                  boton="Registrar consumo"
                  guardar={async v => {
                    await enviar("POST", `produccion/ordenes/${ordenId}/consumos`, {
                      lineas: [{
                        insumoId: Number(v.texto("insumoId")),
                        almacenamientoId: Number(v.texto("almacenamientoId")),
                        cantidad: v.numero("cantidad"),
                      }],
                    });
                    listo("Consumo registrado.");
                    ordenQ.recargar();
                  }}
                >
                  <Lista titulo="Insumo" nombre="insumoId" vacia="Elegir" opciones={insumos} />
                  <Lista titulo="Almacén" nombre="almacenamientoId" vacia="Elegir" opciones={almacenes} />
                  <Numero titulo="Cantidad" nombre="cantidad" decimales />
                </Formulario>
              </Seccion>

              <Seccion titulo="Registrar resultados y generar lote">
                <Formulario
                  boton="Finalizar y cargar stock"
                  guardar={async v => {
                    const almId = Number(v.texto("almacenamientoId"));
                    const fmtId = Number(v.texto("formatoId"));
                    const paq = v.numero("cantidadPaquetes");
                    const cantPerdida = v.numero("perdidaCantidad");
                    await enviar("POST", `produccion/ordenes/${ordenId}/resultados`, {
                      cantidadObtenida: v.numero("cantidadObtenida"),
                      cantidadAprobada: v.numero("cantidadAprobada"),
                      perdidas: cantPerdida > 0 ? [{ motivo: v.texto("perdidaMotivo") || "Merma", cantidad: cantPerdida }] : [],
                      fechaElaboracion: v.texto("fechaElaboracion"),
                      fechaVencimiento: v.texto("fechaVencimiento") || null,
                      distribucion: fmtId > 0 && paq > 0 ? [{ formatoId: fmtId, almacenamientoId: almId, cantidadPaquetes: paq }] : [],
                      almacenamientoId: almId,
                    });
                    listo("Producción completada e ingresada a inventario.");
                    ordenQ.recargar();
                  }}
                >
                  <Numero titulo="Cantidad obtenida" nombre="cantidadObtenida" valor={orden.cantidadPlanificada} />
                  <Numero titulo="Cantidad aprobada" nombre="cantidadAprobada" valor={orden.cantidadPlanificada} />
                  <Texto titulo="Fecha elaboración" nombre="fechaElaboracion" type="date" valor={hoy()} required />
                  <Texto titulo="Fecha vencimiento" nombre="fechaVencimiento" type="date" valor={hoy()} />
                  <Lista titulo="Almacén destino" nombre="almacenamientoId" vacia="Elegir" opciones={almacenes} />
                  <Lista titulo="Formato de empaque" nombre="formatoId" vacia="Elegir" opciones={formatos} />
                  <Numero titulo="Paquetes empacados" nombre="cantidadPaquetes" valor={1} />
                  <Numero titulo="Pérdidas (opcional)" nombre="perdidaCantidad" valor={0} required={false} />
                  <Texto titulo="Motivo pérdida (opcional)" nombre="perdidaMotivo" />
                </Formulario>
              </Seccion>
            </>
          )}
        </>
      )}
      <footer><Boton onClick={cerrar}>Cerrar</Boton></footer>
    </Dialogo>
  );
}

function RecetasProducto({ permisos }: { permisos: string[] }) {
  const api = useApiPersonal();
  const enviar = useEnviar();
  const productos = useOpciones<Producto>("productos", x => x.productoId, x => x.nombre);
  const insumos = useOpciones<Insumo>("insumos", x => x.insumoId, x => `${x.nombre} (${x.unidadMedida})`);
  const [prodId, setProdId] = useState("");
  const [lineas, setLineas] = useState<LineaEditable[]>([]);
  const [costo, setCosto] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    if (!prodId) return;
    let activo = true;
    api<{ costoEstimadoPorUnidad?: number; lineas?: { insumoId: number; cantidadPorUnidad: number }[] }>(`productos/${prodId}/receta`)
      .then(res => {
        if (!activo) return;
        setCosto(res?.costoEstimadoPorUnidad ?? null);
        setLineas((res?.lineas ?? []).map(l => ({ id: String(l.insumoId), cantidad: String(l.cantidadPorUnidad), costo: "" })));
      })
      .catch(() => {
        if (!activo) return;
        setCosto(null);
        setLineas([]);
      });
    return () => { activo = false; };
  }, [prodId, api]);

  return (
    <>
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      <div className={base.filters}>
        <label>
          Producto
          <select value={prodId} onChange={e => { setProdId(e.target.value); setAviso(""); }}>
            <option value="">Seleccionar producto</option>
            {productos.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
          </select>
        </label>
      </div>
      {prodId && (
        <>
          {costo !== null && <p>Costo estimado por unidad: <strong>{moneda(costo)}</strong></p>}
          {permisos.includes("produccion.crear") ? (
            <Formulario
              boton="Guardar receta"
              guardar={async () => {
                await enviar("PUT", `productos/${prodId}/receta`, {
                  lineas: lineas
                    .filter(l => Number(l.id) > 0 && Number(l.cantidad) > 0)
                    .map(l => ({ insumoId: Number(l.id), cantidadPorUnidad: Number(l.cantidad) })),
                });
                setAviso("Receta actualizada.");
              }}
            >
              <EditorLineas opciones={insumos} lineas={lineas} cambiar={setLineas} />
            </Formulario>
          ) : (
            <ul className={s.resumenLineas}>
              {lineas.map((l, i) => <li key={i}><span>Insumo #{l.id}</span><b>{l.cantidad}</b></li>)}
            </ul>
          )}
        </>
      )}
    </>
  );
}

/* ---------- Inventario con ajustes, exclusión de vencidos y conversiones ---------- */

export function InventarioReal({ permisos }: { permisos: string[] }) {
  const enviar = useEnviar();
  const [aviso, setAviso] = useState("");
  const lotesQ = useLista<Lote>("inventario/lotes");
  const existQ = useLista<Existencia>("inventario/existencias");
  const insumos = useOpciones<Insumo>("insumos", x => x.insumoId, x => `${x.nombre} (${x.unidadMedida})`);
  const almacenes = useOpciones<Almacen>("almacenes", x => x.almacenamientoId, x => x.nombre);
  const [excluirLote, setExcluirLote] = useState<Lote | null>(null);
  const [ajustarProd, setAjustarProd] = useState<Existencia | null>(null);
  const [convertir, setConvertir] = useState<Existencia | null>(null);

  const tabs = [
    "Lotes",
    "Existencias",
    "Movimientos",
    ...(permisos.includes("inventario.ajustar") ? ["Ajustar insumo"] : []),
  ];

  return (
    <section className={base.surface}>
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      <Pestanas opciones={tabs}>
        {p => {
          if (p === "Lotes") {
            return (
              <>
                <Estado cargando={lotesQ.cargando} error={lotesQ.error} recargar={lotesQ.recargar} />
                {!lotesQ.cargando && !lotesQ.error && (
                  <Tabla
                    filas={lotesQ.filas}
                    clave={x => x.loteId}
                    buscar={x => `${x.codigoLote} ${x.producto}`}
                    vacio="No hay lotes registrados."
                    columnas={[
                      { titulo: "Lote", celda: x => <><strong>{x.codigoLote}</strong><br /><small>{x.producto}</small></> },
                      { titulo: "Elaborado", celda: x => fecha(x.fechaElaboracion) },
                      { titulo: "Vence", celda: x => <>{fecha(x.fechaVencimiento)}{x.vencido ? <> {estado("vencido")}</> : x.proximoAVencer ? <> {estado("pendiente")}</> : null}</> },
                      { titulo: "Disponible", celda: x => numero(x.disponible), numero: true },
                      { titulo: "Reservado", celda: x => numero(x.reservado), numero: true },
                      { titulo: "No apto", celda: x => numero(x.noApta), numero: true },
                      ...(permisos.includes("inventario.ajustar")
                        ? [{ titulo: "", celda: (x: Lote) => <Boton tipo="peligro" onClick={() => setExcluirLote(x)}>Excluir</Boton> }]
                        : []),
                    ]}
                  />
                )}
              </>
            );
          }
          if (p === "Existencias") {
            return (
              <>
                <Estado cargando={existQ.cargando} error={existQ.error} recargar={existQ.recargar} />
                {!existQ.cargando && !existQ.error && (
                  <Tabla
                    filas={existQ.filas}
                    clave={x => `${x.loteId}-${x.formatoId}-${x.almacenamientoId}`}
                    buscar={x => `${x.producto ?? ""} ${x.codigoLote ?? ""} ${x.formato ?? ""} ${x.almacen ?? ""}`}
                    vacio="No hay existencias registradas."
                    columnas={[
                      { titulo: "Producto / Lote", celda: x => <><strong>{x.producto ?? `Lote #${x.loteId}`}</strong><br /><small>{x.codigoLote ?? `Lote ${x.loteId}`}</small></> },
                      { titulo: "Formato", celda: x => x.formato ?? `#${x.formatoId}` },
                      { titulo: "Almacén", celda: x => x.almacen ?? `#${x.almacenamientoId}` },
                      { titulo: "Disponible", celda: x => numero(x.disponible ?? x.cantidad ?? 0), numero: true },
                      { titulo: "Reservado", celda: x => numero(x.reservado ?? 0), numero: true },
                      {
                        titulo: "",
                        celda: x => (
                          <div className={base.actions}>
                            {permisos.includes("inventario.ajustar") && <Boton onClick={() => setAjustarProd(x)}>Ajustar</Boton>}
                            {permisos.includes("inventario.convertir") && <Boton onClick={() => setConvertir(x)}>Convertir</Boton>}
                          </div>
                        ),
                      },
                    ]}
                  />
                )}
              </>
            );
          }
          if (p === "Movimientos") {
            return (
              <ModuloLista<Record<string, unknown>>
                ruta="inventario/movimientos"
                clave={x => JSON.stringify(x)}
                vacio="No hay movimientos registrados."
                columnas={[
                  { titulo: "Fecha", celda: x => fechaHora(String(x.fecha ?? x.fechaMovimiento ?? "")) },
                  { titulo: "Tipo", celda: x => String(x.tipo ?? x.operacion ?? "—") },
                  { titulo: "Artículo", celda: x => String(x.producto ?? x.insumo ?? x.articulo ?? "—") },
                  { titulo: "Cantidad", celda: x => numero(Number(x.cantidad ?? 0)), numero: true },
                  { titulo: "Motivo", celda: x => String(x.motivo ?? x.observaciones ?? "—") },
                ]}
              />
            );
          }
          return (
            <Formulario
              boton="Registrar ajuste de insumo"
              guardar={async v => {
                await enviar("POST", "inventario/ajustes/insumo", {
                  insumoId: Number(v.texto("insumoId")),
                  almacenamientoId: Number(v.texto("almacenamientoId")),
                  cantidadResultante: v.numero("cantidadResultante"),
                  motivo: v.texto("motivo"),
                });
                setAviso("Ajuste de insumo registrado.");
              }}
            >
              <Lista titulo="Insumo" nombre="insumoId" vacia="Elegir insumo" opciones={insumos} />
              <Lista titulo="Almacén" nombre="almacenamientoId" vacia="Elegir almacén" opciones={almacenes} />
              <Numero titulo="Cantidad resultante" nombre="cantidadResultante" decimales />
              <Area titulo="Motivo" nombre="motivo" required />
            </Formulario>
          );
        }}
      </Pestanas>

      {excluirLote && (
        <Confirmar
          titulo={`Excluir lote ${excluirLote.codigoLote}`}
          detalle="Las unidades disponibles de este lote se marcarán como no aptas y no podrán venderse."
          boton="Confirmar exclusión"
          peligro
          cerrar={() => setExcluirLote(null)}
          aceptar={async () => {
            await enviar("POST", `inventario/lotes/${excluirLote.loteId}/excluir`);
            setAviso(`Lote ${excluirLote.codigoLote} marcado como no apto.`);
            lotesQ.recargar();
            existQ.recargar();
          }}
        />
      )}

      {ajustarProd && (
        <Dialogo titulo="Ajustar existencia de producto" cerrar={() => setAjustarProd(null)}>
          <Formulario
            boton="Guardar ajuste"
            cancelar={() => setAjustarProd(null)}
            guardar={async v => {
              await enviar("POST", "inventario/ajustes/producto", {
                loteId: ajustarProd.loteId,
                formatoId: ajustarProd.formatoId,
                almacenamientoId: ajustarProd.almacenamientoId,
                cantidadResultante: v.numero("cantidadResultante"),
                motivo: v.texto("motivo"),
              });
              setAjustarProd(null);
              setAviso("Existencia ajustada.");
              existQ.recargar();
            }}
          >
            <Numero titulo="Cantidad resultante" nombre="cantidadResultante" valor={ajustarProd.disponible ?? ajustarProd.cantidad ?? 0} />
            <Area titulo="Motivo" nombre="motivo" required />
          </Formulario>
        </Dialogo>
      )}

      {convertir && (
        <Dialogo titulo="Convertir formato dentro del lote" cerrar={() => setConvertir(null)}>
          <Formulario
            boton="Convertir paquetes"
            cancelar={() => setConvertir(null)}
            guardar={async v => {
              await enviar("POST", "inventario/conversiones", {
                loteId: convertir.loteId,
                formatoOrigenId: convertir.formatoId,
                formatoDestinoId: v.numero("formatoDestinoId"),
                almacenamientoId: convertir.almacenamientoId,
                cantidadPaquetes: v.numero("cantidadPaquetes"),
              });
              setConvertir(null);
              setAviso("Conversión registrada.");
              existQ.recargar();
            }}
          >
            <Numero titulo="Formato destino ID" nombre="formatoDestinoId" min={1} />
            <Numero titulo="Cantidad de paquetes origen" nombre="cantidadPaquetes" valor={1} min={1} />
          </Formulario>
        </Dialogo>
      )}
    </section>
  );
}
