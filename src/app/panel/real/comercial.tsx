"use client";
import { useEffect, useState, type FormEvent } from "react";
import { mensajeError } from "@/lib/personal";
import { useApiPersonal } from "../acceso-api";
import Dialogo from "../dialogo";
import useConsulta from "../use-consulta";
import Mapa from "../gestion/mapa";
import {
  activoInactivo, Boton, Confirmar, Detalles, Formulario,
  Lista, Numero, Pestanas, Seccion, Tabla, Texto,
} from "../gestion/ui";
import { fecha, fechaHora, medios, moneda, numero } from "../gestion/textos";
import base from "../centro.module.css";
import s from "../gestion/gestion.module.css";
import { Estado, ModuloCrud, estado, useEnviar, useLista, useOpciones, type ConfigCrud } from "./recurso";

type ClienteApi = {
  clienteId: number;
  tipo: string;
  nombreUsuario?: string;
  razonSocial: string;
  ci?: string | null;
  nit?: string | null;
  telefono?: string | null;
  correo?: string | null;
  preferidoCanal?: string | null;
  estado: string;
};
type DireccionApi = {
  direccionId: number;
  alias: string;
  direccion: string;
  referencias?: string | null;
  latitud: number;
  longitud: number;
  contactoRecepcion?: string | null;
  telefonoRecepcion?: string | null;
  zonaId?: number | null;
  estado: string;
};
type CreditoApi = { estado: string; limite: number; plazoDias: number; condiciones?: string | null };
type SaldosApi = { deudaTotal?: number; saldoPendiente?: number; pendientePedidos?: number };
type Venta = { ventaId: number; cliente: string | null; tipo: string; fecha: string; total: number; pagado: number; saldo: number; estado: string; estadoPago: string; pedidoClienteId: number | null };
type LineaVenta = { producto: string; formato: string; codigoLote: string; cantidadPaquetes: number; precioUnitarioCobrado: number; importe: number };
type PagoVenta = { pagoId: number; fecha: string; importe: number; medio: string; estado: string; comprobanteUrl?: string | null };
type Reembolso = { reembolsoId: number; pagoId: number; pedidoClienteId?: number | null; importe: number; medio: string; estado: string };
type Existencia = { loteId: number; formatoId: number; almacenamientoId: number; producto?: string; formato?: string; codigoLote?: string; disponible?: number; precio?: number; precioPaquete?: number };
type TipoActivo = { tipoActivoId: number; nombre: string; valorReposicion: number; estado: string };
type Prestamo = { prestamoId: number; cliente?: string; clienteId: number; tipoActivo?: string; tipoActivoId?: number; cantidad: number; pendiente?: number; fechaEntrega: string; plazoDevolucion: string | null; estado: string };
type Devolucion = { fecha?: string; fechaDevolucion?: string; cantidad: number; estadoActivo: string };
type Cargo = { cargoId: number; cliente?: string; clienteId: number; importeTotal?: number; importe?: number; saldo?: number; estado: string };

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });

/* ---------- Ventas, pagos QR, reembolsos y venta local ---------- */

export function VentasReal({ permisos }: { permisos: string[] }) {
  const { filas, cargando, error, recargar } = useLista<Venta>("ventas");
  const [abierta, setAbierta] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");
  const tabs = [
    "Ventas",
    ...(permisos.includes("ventas.crear") ? ["Nueva venta"] : []),
    ...(permisos.includes("reportes.leer") || permisos.includes("pedidos.gestionar") ? ["Reembolsos"] : []),
  ];

  return (
    <section className={base.surface}>
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      <Pestanas opciones={tabs}>
        {activa => {
          if (activa === "Nueva venta") {
            return <NuevaVentaLocal permisos={permisos} avisar={m => { setAviso(m); recargar(); }} />;
          }
          if (activa === "Reembolsos") {
            return <ReembolsosReal puedeGestionar={permisos.includes("pedidos.gestionar")} avisar={setAviso} />;
          }
          return (
            <>
              <Estado cargando={cargando} error={error} recargar={recargar} />
              {!cargando && !error && (
                <Tabla
                  filas={filas}
                  clave={x => x.ventaId}
                  buscar={x => `${x.ventaId} ${x.cliente ?? ""} ${x.estado}`}
                  vacio="Todavía no hay ventas."
                  columnas={[
                    { titulo: "N.º", celda: x => <strong>{x.ventaId}</strong> },
                    { titulo: "Fecha", celda: x => fechaHora(x.fecha) },
                    { titulo: "Cliente", celda: x => x.cliente ?? "Sin cliente" },
                    { titulo: "Origen", celda: x => (x.pedidoClienteId ? `Pedido ${x.pedidoClienteId}` : "Local") },
                    { titulo: "Total", celda: x => moneda(x.total), numero: true },
                    { titulo: "Saldo", celda: x => moneda(x.saldo), numero: true },
                    { titulo: "Estado", celda: x => <>{estado(x.estado)} {estado(x.estadoPago)}</> },
                    { titulo: "", celda: x => <Boton onClick={() => setAbierta(x.ventaId)}>Ver / Cobrar</Boton> },
                  ]}
                />
              )}
            </>
          );
        }}
      </Pestanas>

      {abierta !== null && (
        <Dialogo titulo={`Venta #${abierta}`} cerrar={() => setAbierta(null)}>
          <DetalleVentaReal
            id={abierta}
            permisos={permisos}
            listo={m => { setAviso(m); recargar(); }}
          />
        </Dialogo>
      )}
    </section>
  );
}

function DetalleVentaReal({ id, permisos, listo }: { id: number; permisos: string[]; listo: (m: string) => void }) {
  const api = useApiPersonal();
  const enviar = useEnviar();
  const ventaQ = useConsulta<(Venta & { subtotal: number; descuentoTotal: number; costoEnvio: number; lineas: LineaVenta[]; pagos: PagoVenta[] }) | null>(`ventas/${id}`, null);
  const pagosQ = useConsulta<PagoVenta[] | { items: PagoVenta[] }>(permisos.includes("pagos.leer") ? `ventas/${id}/pagos` : "ventas/" + id, []);
  const compQ = useConsulta<Record<string, unknown> | null>(`ventas/${id}/comprobante`, null);
  const [pedidoInfo, setPedidoInfo] = useState<{ modalidad?: string; estado?: string; direccion?: string | null } | null>(null);
  const [rechazarId, setRechazarId] = useState<number | null>(null);
  const [errAccion, setErrAccion] = useState("");
  const v = ventaQ.datos;
  const pedidoAsociadoId = v?.pedidoClienteId ?? null;

  useEffect(() => {
    if (!pedidoAsociadoId) return;
    let activo = true;
    api<{ modalidad?: string; estado?: string; direccion?: string | null }>(`pedidos/${pedidoAsociadoId}`)
      .then(p => { if (activo) setPedidoInfo(p); })
      .catch(() => { if (activo) setPedidoInfo(null); });
    return () => { activo = false; };
  }, [pedidoAsociadoId, api]);

  if (!v) return <Estado cargando={ventaQ.cargando} error={ventaQ.error} recargar={ventaQ.recargar} />;

  const pagosApi = Array.isArray(pagosQ.datos) ? pagosQ.datos : (pagosQ.datos as { pagos?: PagoVenta[]; items?: PagoVenta[] })?.pagos ?? (pagosQ.datos as { items?: PagoVenta[] })?.items ?? [];
  const pagos = pagosApi.length ? pagosApi : (v.pagos ?? []);

  return (
    <div style={{ padding: "0 24px 24px" }}>
      {errAccion && <p className={base.error} role="alert">{errAccion}</p>}
      <Detalles
        datos={[
          ["Cliente", v.cliente ?? "Sin cliente"],
          ["Fecha", fechaHora(v.fecha)],
          ["Tipo", v.tipo === "credito" ? "Crédito" : v.tipo === "pedido" ? "Pedido web" : "Contado"],
          ...(v.pedidoClienteId ? [["Pedido web", `#${v.pedidoClienteId}`] as const] : []),
          ...(pedidoInfo?.modalidad ? [["Modalidad", pedidoInfo.modalidad === "domicilio" ? "Entrega a domicilio" : "Retiro en local"] as const] : []),
          ...(pedidoInfo?.direccion ? [["Dirección de entrega", pedidoInfo.direccion] as const] : []),
          ...(pedidoInfo?.estado ? [["Estado del pedido", estado(pedidoInfo.estado)] as const] : []),
          ["Subtotal", moneda(v.subtotal)],
          ["Descuento", moneda(v.descuentoTotal)],
          ["Envío", moneda(v.costoEnvio)],
          ["Total", moneda(v.total)],
          ["Pagado", moneda(v.pagado)],
          ["Saldo", moneda(v.saldo)],
        ]}
      />
      {v.estado === "pendiente" && permisos.includes("ventas.confirmar") && (
        <div className={base.actions} style={{ marginBottom: 16 }}>
          <Boton
            tipo="principal"
            onClick={async () => {
              setErrAccion("");
              try {
                await enviar("POST", `ventas/${id}/confirmar`, { confirmarEntrega: true });
                listo(`Venta #${id} confirmada.`);
                ventaQ.recargar();
                compQ.recargar();
              } catch (e) { setErrAccion(mensajeError(e)); }
            }}
          >
            Confirmar venta y descontar existencias
          </Boton>
        </div>
      )}

      <h3>Productos</h3>
      <Tabla
        filas={v.lineas}
        clave={l => `${l.codigoLote}-${l.formato}`}
        columnas={[
          { titulo: "Producto", celda: l => <>{l.producto}<br /><small>{l.formato} · lote {l.codigoLote}</small></> },
          { titulo: "Cantidad", celda: l => l.cantidadPaquetes, numero: true },
          { titulo: "Precio", celda: l => moneda(l.precioUnitarioCobrado), numero: true },
          { titulo: "Importe", celda: l => moneda(l.importe), numero: true },
        ]}
      />

      <h3>Pagos y revisión QR</h3>
      <Tabla
        filas={pagos}
        clave={p => p.pagoId}
        vacio="Sin pagos registrados."
        columnas={[
          { titulo: "Fecha", celda: p => fechaHora(p.fecha) },
          { titulo: "Medio", celda: p => medios[p.medio as keyof typeof medios] ?? p.medio },
          { titulo: "Importe", celda: p => moneda(p.importe), numero: true },
          { titulo: "Estado", celda: p => estado(p.estado) },
          {
            titulo: "",
            celda: p => p.estado === "pendiente" && permisos.includes("pagos.revisar") && (
              <div className={base.actions}>
                <Boton
                  tipo="principal"
                  onClick={async () => {
                    await enviar("POST", `ventas/${id}/pagos/${p.pagoId}/revision`, { aprobar: true, motivo: null });
                    listo("Pago QR aprobado.");
                    ventaQ.recargar();
                    pagosQ.recargar();
                  }}
                >
                  Aprobar
                </Boton>
                <Boton tipo="peligro" onClick={() => setRechazarId(p.pagoId)}>Rechazar</Boton>
              </div>
            ),
          },
        ]}
      />

      {permisos.includes("pagos.crear") && v.saldo > 0 && (
        <Seccion titulo="Registrar pago">
          <Formulario
            boton="Registrar pago"
            guardar={async f => {
              const medio = f.opcion("medio");
              const res = await enviar<{ pagoId?: number }>("POST", `ventas/${id}/pagos`, {
                importe: f.numero("importe"),
                medio,
                estado: medio === "qr" ? "pendiente" : "confirmado",
              });
              const url = f.texto("imagenUrl");
              if (url && res?.pagoId) {
                await enviar("POST", `ventas/${id}/pagos/${res.pagoId}/comprobante`, { imagenUrl: url });
              }
              listo("Pago registrado.");
              ventaQ.recargar();
              pagosQ.recargar();
            }}
          >
            <Numero titulo="Importe (Bs)" nombre="importe" valor={v.saldo} decimales />
            <Lista titulo="Medio" nombre="medio" valor="efectivo" opciones={[["efectivo", "Efectivo"], ["qr", "QR"], ["transferencia", "Transferencia"], ["tarjeta", "Tarjeta"]]} />
            <Texto titulo="URL comprobante QR (opcional)" nombre="imagenUrl" />
          </Formulario>
        </Seccion>
      )}

      {compQ.datos && (
        <Seccion titulo="Comprobante digital">
          <pre style={{ fontSize: 12, overflow: "auto", padding: 12, borderRadius: 8, background: "var(--panel-bg-subtle)" }}>
            {JSON.stringify(compQ.datos, null, 2)}
          </pre>
        </Seccion>
      )}

      {rechazarId !== null && (
        <Confirmar
          titulo={`Rechazar pago #${rechazarId}`}
          detalle="El pago QR quedará rechazado y no descontará el saldo."
          boton="Confirmar rechazo"
          peligro
          motivo="Motivo del rechazo"
          cerrar={() => setRechazarId(null)}
          aceptar={async motivo => {
            await enviar("POST", `ventas/${id}/pagos/${rechazarId}/revision`, { aprobar: false, motivo });
            listo("Pago QR rechazado.");
            ventaQ.recargar();
            pagosQ.recargar();
          }}
        />
      )}
    </div>
  );
}

function NuevaVentaLocal({ permisos, avisar }: { permisos: string[]; avisar: (m: string) => void }) {
  const enviar = useEnviar();
  const clientes = useOpciones<ClienteApi>("clientes", x => x.clienteId, x => x.razonSocial);
  const existQ = useLista<Existencia>("inventario/existencias?soloDisponibles=true");
  const [clienteId, setClienteId] = useState("");
  const [tipo, setTipo] = useState<"contado" | "credito">("contado");
  const [lineas, setLineas] = useState<{ loteId: number; formatoId: number; almacenamientoId: number; cantidadPaquetes: number; precioUnitario: number; nombre: string }[]>([]);
  const [confirmarAhora, setConfirmarAhora] = useState(true);
  const [pagoMedio, setPagoMedio] = useState("efectivo");
  const [pagoImporte, setPagoImporte] = useState(0);
  const [comprobanteUrl, setComprobanteUrl] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  function agregar(e: Existencia) {
    const precio = Number(e.precio ?? e.precioPaquete ?? 0);
    const nombre = `${e.producto ?? `Lote #${e.loteId}`} (${e.formato ?? `Fmt #${e.formatoId}`})`;
    setLineas(prev => {
      const idx = prev.findIndex(x => x.loteId === e.loteId && x.formatoId === e.formatoId && x.almacenamientoId === e.almacenamientoId);
      if (idx >= 0) return prev.map((x, i) => (i === idx ? { ...x, cantidadPaquetes: x.cantidadPaquetes + 1 } : x));
      return [...prev, { loteId: e.loteId, formatoId: e.formatoId, almacenamientoId: e.almacenamientoId, cantidadPaquetes: 1, precioUnitario: precio, nombre }];
    });
  }

  const total = lineas.reduce((sum, l) => sum + l.cantidadPaquetes * l.precioUnitario, 0);

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (!clienteId || !lineas.length) {
      setError("Elige un cliente y al menos un producto.");
      return;
    }
    setOcupado(true);
    setError("");
    try {
      const res = await enviar<{ ventaId?: number }>("POST", "ventas", {
        clienteId: Number(clienteId),
        tipo,
        pedidoClienteId: null,
        costoEnvio: 0,
        descuentoTotal: 0,
        lineas: lineas.map(l => ({
          loteId: l.loteId,
          formatoId: l.formatoId,
          almacenamientoId: l.almacenamientoId,
          cantidadPaquetes: l.cantidadPaquetes,
          precioUnitario: l.precioUnitario,
          descuentoLinea: 0,
        })),
        promociones: [],
      });
      const vid = res?.ventaId;
      if (vid && confirmarAhora && permisos.includes("ventas.confirmar")) {
        await enviar("POST", `ventas/${vid}/confirmar`, { confirmarEntrega: true });
      }
      if (vid && pagoImporte > 0 && permisos.includes("pagos.crear")) {
        const pago = await enviar<{ pagoId?: number }>("POST", `ventas/${vid}/pagos`, {
          importe: pagoImporte,
          medio: pagoMedio,
          estado: pagoMedio === "qr" ? "pendiente" : "confirmado",
        });
        if (pagoMedio === "qr" && comprobanteUrl.trim() && pago?.pagoId) {
          await enviar("POST", `ventas/${vid}/pagos/${pago.pagoId}/comprobante`, { imagenUrl: comprobanteUrl.trim() });
        }
      }
      setLineas([]);
      setPagoImporte(0);
      setComprobanteUrl("");
      avisar(`Venta #${vid ?? ""} registrada.`);
      existQ.recargar();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className={s.dosColumnas}>
      <Seccion titulo="Existencias disponibles">
        <Estado cargando={existQ.cargando} error={existQ.error} recargar={existQ.recargar} />
        {!existQ.cargando && !existQ.error && (
          <Tabla
            filas={existQ.filas}
            clave={x => `${x.loteId}-${x.formatoId}-${x.almacenamientoId}`}
            buscar={x => `${x.producto ?? ""} ${x.codigoLote ?? ""} ${x.formato ?? ""}`}
            vacio="Sin existencias disponibles."
            columnas={[
              { titulo: "Producto / Lote", celda: x => <><strong>{x.producto ?? `Lote #${x.loteId}`}</strong><br /><small>{x.formato} · {x.codigoLote}</small></> },
              { titulo: "Disp.", celda: x => numero(x.disponible ?? 0), numero: true },
              { titulo: "Precio", celda: x => moneda(x.precio ?? x.precioPaquete ?? 0), numero: true },
              { titulo: "", celda: x => <Boton onClick={() => agregar(x)}>+ Agregar</Boton> },
            ]}
          />
        )}
      </Seccion>
      <Seccion titulo="Nueva venta en el local">
        {error && <p className={base.error} role="alert">{error}</p>}
        <form className={base.form} onSubmit={submit}>
          <label>Cliente
            <select required value={clienteId} onChange={e => setClienteId(e.target.value)}>
              <option value="">Elegir cliente</option>
              {clientes.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
            </select>
          </label>
          <label>Tipo de venta
            <select value={tipo} onChange={e => setTipo(e.target.value as "contado" | "credito")}>
              <option value="contado">Contado</option>
              <option value="credito">Crédito</option>
            </select>
          </label>
          <ul className={s.resumenLineas}>
            {lineas.map((l, idx) => (
              <li key={idx}>
                <span><b>{l.nombre}</b></span>
                <div className={base.actions}>
                  <input type="number" min={1} style={{ width: 64 }} value={l.cantidadPaquetes} onChange={e => setLineas(prev => prev.map((x, i) => (i === idx ? { ...x, cantidadPaquetes: Math.max(1, Number(e.target.value) || 1) } : x)))} />
                  <input type="number" min={0} step="any" style={{ width: 84 }} value={l.precioUnitario} onChange={e => setLineas(prev => prev.map((x, i) => (i === idx ? { ...x, precioUnitario: Number(e.target.value) || 0 } : x)))} />
                  <Boton onClick={() => setLineas(prev => prev.filter((_, i) => i !== idx))}>×</Boton>
                </div>
              </li>
            ))}
            {!lineas.length && <li>Agrega productos desde la lista izquierda.</li>}
          </ul>
          <p><strong>Total: {moneda(total)}</strong></p>
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" checked={confirmarAhora} onChange={e => setConfirmarAhora(e.target.checked)} />
            Confirmar venta inmediatamente
          </label>
          {permisos.includes("pagos.crear") && (
            <div className={base.formGrid}>
              <label>Pago inicial (Bs)
                <input type="number" min={0} step="any" value={pagoImporte} onChange={e => setPagoImporte(Number(e.target.value) || 0)} />
              </label>
              <label>Medio
                <select value={pagoMedio} onChange={e => setPagoMedio(e.target.value)}>
                  <option value="efectivo">Efectivo</option>
                  <option value="qr">QR</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="tarjeta">Tarjeta</option>
                </select>
              </label>
              {pagoMedio === "qr" && (
                <label>URL comprobante QR
                  <input value={comprobanteUrl} onChange={e => setComprobanteUrl(e.target.value)} placeholder="https://..." />
                </label>
              )}
            </div>
          )}
          <button className={base.button} disabled={ocupado || !lineas.length}>{ocupado ? "Guardando…" : "Registrar venta"}</button>
        </form>
      </Seccion>
    </div>
  );
}

function ReembolsosReal({ puedeGestionar, avisar }: { puedeGestionar: boolean; avisar: (m: string) => void }) {
  const enviar = useEnviar();
  const { filas, cargando, error, recargar } = useLista<Reembolso>("reembolsos", false);
  return (
    <>
      <Estado cargando={cargando} error={error} recargar={recargar} />
      {!cargando && !error && (
        <Tabla
          filas={filas}
          clave={x => x.reembolsoId}
          vacio="No hay reembolsos registrados."
          columnas={[
            { titulo: "N.º", celda: x => `#${x.reembolsoId}` },
            { titulo: "Pago", celda: x => `#${x.pagoId}` },
            { titulo: "Importe", celda: x => moneda(x.importe), numero: true },
            { titulo: "Medio", celda: x => x.medio },
            { titulo: "Estado", celda: x => estado(x.estado) },
            {
              titulo: "",
              celda: x => x.estado === "pendiente" && puedeGestionar && (
                <div className={base.actions}>
                  <Boton tipo="principal" onClick={async () => { await enviar("POST", `reembolsos/${x.reembolsoId}/revision`, { aprobar: true, motivo: null }); avisar("Reembolso aprobado."); recargar(); }}>Aprobar</Boton>
                  <Boton tipo="peligro" onClick={async () => { await enviar("POST", `reembolsos/${x.reembolsoId}/revision`, { aprobar: false, motivo: "Rechazado desde panel" }); avisar("Reembolso rechazado."); recargar(); }}>Rechazar</Boton>
                </div>
              ),
            },
          ]}
        />
      )}
    </>
  );
}

/* ---------- Préstamos y devoluciones de envases ---------- */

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

export function PrestamosReal({ permisos }: { permisos: string[] }) {
  const [aviso, setAviso] = useState("");

  return (
    <section className={base.surface}>
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      <Pestanas opciones={["Préstamos", "Cargos de reposición", "Tipos de envase"]}>
        {p => {
          if (p === "Tipos de envase") return <ModuloCrud config={tiposActivo} permisos={permisos} />;
          if (p === "Cargos de reposición") return <TabCargosReposicion permisos={permisos} avisar={setAviso} />;
          return <TabPrestamos permisos={permisos} avisar={setAviso} />;
        }}
      </Pestanas>
    </section>
  );
}

function TabPrestamos({ permisos, avisar }: { permisos: string[]; avisar: (m: string) => void }) {
  const prestQ = useLista<Prestamo>("activos/prestamos");
  const [crear, setCrear] = useState(false);
  const [detalleId, setDetalleId] = useState<number | null>(null);

  return (
    <>
      <Estado cargando={prestQ.cargando} error={prestQ.error} recargar={prestQ.recargar} />
      {!prestQ.cargando && !prestQ.error && (
        <Tabla
          filas={prestQ.filas}
          clave={x => x.prestamoId}
          buscar={x => `${x.cliente ?? x.clienteId} ${x.tipoActivo ?? ""}`}
          vacio="No hay envases prestados."
          accion={permisos.includes("activos.prestar") && <Boton tipo="principal" onClick={() => setCrear(true)}>+ Registrar préstamo</Boton>}
          columnas={[
            { titulo: "Cliente", celda: x => x.cliente ?? `Cliente ${x.clienteId}` },
            { titulo: "Envase", celda: x => x.tipoActivo ?? "—" },
            { titulo: "Cantidad", celda: x => `${x.cantidad}${x.pendiente !== undefined ? ` (${x.pendiente} pend.)` : ""}`, numero: true },
            { titulo: "Entrega", celda: x => fecha(x.fechaEntrega) },
            { titulo: "Devolver hasta", celda: x => fecha(x.plazoDevolucion) },
            { titulo: "Estado", celda: x => estado(x.estado) },
            { titulo: "", celda: x => <Boton onClick={() => setDetalleId(x.prestamoId)}>Devolución / Cargo</Boton> },
          ]}
        />
      )}

      {crear && (
        <CrearPrestamoModal
          cerrar={() => setCrear(false)}
          listo={() => { setCrear(false); avisar("Préstamo registrado."); prestQ.recargar(); }}
        />
      )}

      {detalleId !== null && (
        <DetallePrestamo
          id={detalleId}
          permisos={permisos}
          cerrar={() => setDetalleId(null)}
          listo={m => { avisar(m); prestQ.recargar(); }}
        />
      )}
    </>
  );
}

function CrearPrestamoModal({ cerrar, listo }: { cerrar: () => void; listo: () => void }) {
  const enviar = useEnviar();
  const clientes = useOpciones<ClienteApi>("clientes", x => x.clienteId, x => x.razonSocial);
  const tipos = useOpciones<TipoActivo>("activos/tipos", x => x.tipoActivoId, x => x.nombre, false);

  return (
    <Dialogo titulo="Registrar préstamo de envases" cerrar={cerrar}>
      <Formulario
        boton="Registrar préstamo"
        cancelar={cerrar}
        guardar={async v => {
          await enviar("POST", "activos/prestamos", {
            clienteId: Number(v.texto("clienteId")),
            tipoActivoId: Number(v.texto("tipoActivoId")),
            cantidad: v.numero("cantidad"),
            fechaEntrega: v.texto("fechaEntrega"),
            plazoDevolucion: v.texto("plazoDevolucion") || null,
          });
          listo();
        }}
      >
        <Lista titulo="Cliente" nombre="clienteId" vacia="Elegir cliente" opciones={clientes} />
        <Lista titulo="Tipo de envase" nombre="tipoActivoId" vacia="Elegir tipo" opciones={tipos} />
        <Numero titulo="Cantidad" nombre="cantidad" valor={1} min={1} />
        <Texto titulo="Fecha entrega" nombre="fechaEntrega" type="date" valor={hoy()} required />
        <Texto titulo="Plazo devolución" nombre="plazoDevolucion" type="date" valor={hoy()} />
      </Formulario>
    </Dialogo>
  );
}

function TabCargosReposicion({ permisos, avisar }: { permisos: string[]; avisar: (m: string) => void }) {
  const enviar = useEnviar();
  const cargosQ = useLista<Cargo>("activos/cargos");
  const [cobrar, setCobrar] = useState<Cargo | null>(null);

  return (
    <>
      <Estado cargando={cargosQ.cargando} error={cargosQ.error} recargar={cargosQ.recargar} />
      {!cargosQ.cargando && !cargosQ.error && (
        <Tabla
          filas={cargosQ.filas}
          clave={x => x.cargoId}
          vacio="Sin cargos de reposición."
          columnas={[
            { titulo: "Cargo", celda: x => `#${x.cargoId}` },
            { titulo: "Cliente", celda: x => x.cliente ?? `Cliente #${x.clienteId}` },
            { titulo: "Importe", celda: x => moneda(x.importeTotal ?? x.importe ?? 0), numero: true },
            { titulo: "Estado", celda: x => estado(x.estado) },
            { titulo: "", celda: x => permisos.includes("activos.reponer") && x.estado !== "pagado" && <Boton onClick={() => setCobrar(x)}>Cobrar</Boton> },
          ]}
        />
      )}

      {cobrar && (
        <Dialogo titulo={`Cobrar cargo #${cobrar.cargoId}`} cerrar={() => setCobrar(null)}>
          <Formulario
            boton="Registrar cobro"
            cancelar={() => setCobrar(null)}
            guardar={async v => {
              await enviar("POST", `activos/cargos/${cobrar.cargoId}/pagos`, {
                importe: v.numero("importe"),
                medio: v.opcion("medio"),
              });
              setCobrar(null);
              avisar("Cobro registrado.");
              cargosQ.recargar();
            }}
          >
            <Numero titulo="Importe (Bs)" nombre="importe" valor={cobrar.saldo ?? cobrar.importeTotal ?? cobrar.importe ?? 0} decimales />
            <Lista titulo="Medio" nombre="medio" valor="efectivo" opciones={[["efectivo", "Efectivo"], ["qr", "QR"], ["transferencia", "Transferencia"]]} />
          </Formulario>
        </Dialogo>
      )}
    </>
  );
}

function DetallePrestamo({ id, permisos, cerrar, listo }: { id: number; permisos: string[]; cerrar: () => void; listo: (m: string) => void }) {
  const enviar = useEnviar();
  const pQ = useConsulta<Prestamo | null>(`activos/prestamos/${id}`, null);
  const devQ = useConsulta<Devolucion[] | { items: Devolucion[] }>(`activos/prestamos/${id}/devoluciones`, []);
  const p = pQ.datos;
  const devoluciones = Array.isArray(devQ.datos) ? devQ.datos : devQ.datos?.items ?? [];

  return (
    <Dialogo titulo={`Préstamo #${id}`} cerrar={cerrar}>
      <Estado cargando={pQ.cargando} error={pQ.error} recargar={pQ.recargar} />
      {p && (
        <>
          <Detalles
            datos={[
              ["Cliente", p.cliente ?? `#${p.clienteId}`],
              ["Activo", p.tipoActivo ?? `#${p.tipoActivoId ?? "—"}`],
              ["Cantidad", String(p.cantidad)],
              ["Estado", estado(p.estado)],
            ]}
          />
          <Seccion titulo="Devoluciones">
            <ul className={s.resumenLineas}>
              {devoluciones.map((d, i) => (
                <li key={i}><span>{d.cantidad} u. · Estado: {d.estadoActivo}</span><small>{fecha(d.fechaDevolucion ?? d.fecha)}</small></li>
              ))}
              {!devoluciones.length && <li>Sin devoluciones todavía.</li>}
            </ul>
            {permisos.includes("activos.devolver") && (
              <Formulario
                boton="Registrar devolución"
                guardar={async v => {
                  await enviar("POST", `activos/prestamos/${id}/devoluciones`, {
                    cantidad: v.numero("cantidad"),
                    estadoActivo: v.opcion("estadoActivo"),
                  });
                  listo("Devolución registrada.");
                  pQ.recargar();
                  devQ.recargar();
                }}
              >
                <Numero titulo="Cantidad devuelta" nombre="cantidad" valor={1} min={1} />
                <Lista titulo="Estado del envase" nombre="estadoActivo" valor="bueno" opciones={[["bueno", "Bueno"], ["danado", "Dañado"]]} />
              </Formulario>
            )}
          </Seccion>
          {permisos.includes("activos.reponer") && (
            <Seccion titulo="Generar cargo de reposición">
              <Formulario
                boton="Generar cargo"
                guardar={async v => {
                  await enviar("POST", `activos/prestamos/${id}/reposiciones`, {
                    cantidad: v.numero("cantidad"),
                    importeUnitario: v.numero("importeUnitario"),
                  });
                  listo("Cargo de reposición generado.");
                  pQ.recargar();
                }}
              >
                <Numero titulo="Cantidad no devuelta" nombre="cantidad" valor={1} min={1} />
                <Numero titulo="Importe unitario (Bs)" nombre="importeUnitario" valor={35} decimales />
              </Formulario>
            </Seccion>
          )}
        </>
      )}
      <footer><Boton onClick={cerrar}>Cerrar</Boton></footer>
    </Dialogo>
  );
}

/* ---------- Clientes, direcciones, crédito e historial ---------- */

export function ClientesReal({ permisos, historialInicial = false }: { permisos: string[]; historialInicial?: boolean }) {
  const enviar = useEnviar();
  const { filas, cargando, error, recargar } = useLista<ClienteApi>("clientes");
  const [editar, setEditar] = useState<ClienteApi | "nuevo" | null>(null);
  const [ficha, setFicha] = useState<ClienteApi | null>(null);
  const [aviso, setAviso] = useState("");
  const [tipoCrear, setTipoCrear] = useState("particular");

  return (
    <section className={base.surface}>
      <Estado cargando={cargando} error={error} recargar={recargar} />
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      {!cargando && !error && (
        <Tabla
          filas={filas}
          clave={x => x.clienteId}
          buscar={x => `${x.razonSocial} ${x.ci ?? ""} ${x.nit ?? ""} ${x.telefono ?? ""} ${x.nombreUsuario ?? ""}`}
          vacio="No hay clientes registrados."
          accion={permisos.includes("clientes.crear") && (
            <Boton tipo="principal" onClick={() => { setTipoCrear("particular"); setEditar("nuevo"); }}>+ Nuevo cliente</Boton>
          )}
          columnas={[
            { titulo: "Cliente", celda: x => <><strong>{x.razonSocial}</strong><br /><small>{x.nombreUsuario}</small></> },
            { titulo: "Documento", celda: x => x.ci ? `CI ${x.ci}` : x.nit ? `NIT ${x.nit}` : "—" },
            { titulo: "Tipo", celda: x => x.tipo },
            { titulo: "Contacto", celda: x => <>{x.telefono || x.correo || "—"}</> },
            { titulo: "Estado", celda: x => estado(x.estado) },
            {
              titulo: "",
              celda: x => (
                <div className={base.actions}>
                  <Boton onClick={() => setFicha(x)}>{historialInicial ? "Ver historial" : "Ver ficha"}</Boton>
                  {permisos.includes("clientes.actualizar") && <Boton onClick={() => setEditar(x)}>Editar</Boton>}
                </div>
              ),
            },
          ]}
        />
      )}

      {editar && (
        <Dialogo titulo={editar === "nuevo" ? "Nuevo cliente" : `Editar ${editar.razonSocial}`} cerrar={() => setEditar(null)}>
          <Formulario
            boton="Guardar cliente"
            cancelar={() => setEditar(null)}
            guardar={async v => {
              if (editar === "nuevo") {
                await enviar("POST", "clientes", {
                  tipo: tipoCrear,
                  nombreUsuario: v.texto("nombreUsuario"),
                  contrasena: v.texto("contrasena"),
                  razonSocial: v.texto("razonSocial"),
                  ci: v.texto("ci") || null,
                  nit: v.texto("nit") || null,
                  telefono: v.texto("telefono") || null,
                  correo: v.texto("correo") || null,
                  preferidoCanal: v.opcion("preferidoCanal"),
                });
                setAviso("Cliente registrado.");
              } else {
                await enviar("PUT", `clientes/${editar.clienteId}`, {
                  razonSocial: v.texto("razonSocial"),
                  ci: v.texto("ci") || null,
                  nit: v.texto("nit") || null,
                  telefono: v.texto("telefono") || null,
                  correo: v.texto("correo") || null,
                  preferidoCanal: v.opcion("preferidoCanal"),
                  estado: v.opcion("estado"),
                });
                setAviso("Cliente actualizado.");
              }
              setEditar(null);
              recargar();
            }}
          >
            {editar === "nuevo" && (
              <Lista titulo="Tipo" nombre="tipo" valor={tipoCrear} opciones={[["particular", "Particular"], ["empresa", "Empresa"]]} onChange={e => setTipoCrear(e.target.value)} />
            )}
            <Texto titulo="Nombre o razón social" nombre="razonSocial" valor={editar === "nuevo" ? "" : editar.razonSocial} required />
            <Texto titulo="CI" nombre="ci" valor={editar === "nuevo" ? "" : (editar.ci ?? "")} />
            <Texto titulo="NIT" nombre="nit" valor={editar === "nuevo" ? "" : (editar.nit ?? "")} />
            {editar === "nuevo" && (
              <>
                <Texto titulo="Usuario" nombre="nombreUsuario" required minLength={4} />
                <Texto titulo="Contraseña" nombre="contrasena" type="password" required minLength={6} />
              </>
            )}
            <Texto titulo="Teléfono" nombre="telefono" valor={editar === "nuevo" ? "" : (editar.telefono ?? "")} />
            <Texto titulo="Correo" nombre="correo" type="email" valor={editar === "nuevo" ? "" : (editar.correo ?? "")} />
            <Lista titulo="Canal" nombre="preferidoCanal" valor={editar === "nuevo" ? "correo" : (editar.preferidoCanal ?? "correo")} opciones={[["correo", "Correo"], ["whatsapp", "WhatsApp"]]} />
            {editar !== "nuevo" && <Lista titulo="Estado" nombre="estado" valor={editar.estado} opciones={activoInactivo} />}
          </Formulario>
        </Dialogo>
      )}

      {ficha && (
        <FichaCliente
          cliente={ficha}
          permisos={permisos}
          historialInicial={historialInicial}
          cerrar={() => setFicha(null)}
          avisar={setAviso}
        />
      )}
    </section>
  );
}

function FichaCliente({
  cliente, permisos, historialInicial, cerrar, avisar,
}: {
  cliente: ClienteApi; permisos: string[]; historialInicial: boolean; cerrar: () => void; avisar: (m: string) => void;
}) {
  const enviar = useEnviar();
  const dirsQ = useLista<DireccionApi>(`clientes/${cliente.clienteId}/direcciones`, false);
  const credQ = useConsulta<CreditoApi | null>(permisos.includes("credito.leer") ? `clientes/${cliente.clienteId}/credito` : "clientes/" + cliente.clienteId, null);
  const saldosQ = useConsulta<SaldosApi | null>(permisos.includes("credito.leer") ? `clientes/${cliente.clienteId}/saldos` : "clientes/" + cliente.clienteId, null);
  const histQ = useConsulta<Record<string, unknown> | null>(permisos.includes("clientes.historial.leer") ? `clientes/${cliente.clienteId}/historial` : "clientes/" + cliente.clienteId, null);
  const [dirEditor, setDirEditor] = useState<DireccionApi | "nueva" | null>(null);
  const [punto, setPunto] = useState<{ lat: number; lng: number }>({ lat: -17.3895, lng: -66.1568 });

  const baseTabs = [
    ...(historialInicial && permisos.includes("clientes.historial.leer") ? ["Historial"] : []),
    "Resumen",
    "Direcciones",
    ...(permisos.includes("credito.leer") ? ["Crédito"] : []),
    ...(!historialInicial && permisos.includes("clientes.historial.leer") ? ["Historial"] : []),
  ];

  return (
    <Dialogo titulo={cliente.razonSocial} cerrar={cerrar}>
      <Pestanas opciones={baseTabs}>
        {activa => {
          if (activa === "Resumen") {
            return (
              <Detalles
                datos={[
                  ["Usuario", cliente.nombreUsuario ?? "—"],
                  ["Tipo", cliente.tipo],
                  ["CI / NIT", cliente.ci || cliente.nit || "—"],
                  ["Teléfono", cliente.telefono ?? "—"],
                  ["Correo", cliente.correo ?? "—"],
                  ["Estado", estado(cliente.estado)],
                ]}
              />
            );
          }
          if (activa === "Direcciones") {
            return (
              <>
                {permisos.includes("clientes.actualizar") && (
                  <Boton tipo="principal" onClick={() => { setPunto({ lat: -17.3895, lng: -66.1568 }); setDirEditor("nueva"); }}>+ Agregar dirección</Boton>
                )}
                <Estado cargando={dirsQ.cargando} error={dirsQ.error} recargar={dirsQ.recargar} />
                <ul className={s.resumenLineas} style={{ marginTop: 12 }}>
                  {dirsQ.filas.map(d => (
                    <li key={d.direccionId}>
                      <span><b>{d.alias}</b> · {d.direccion}<small>{d.referencias ?? ""} · {d.contactoRecepcion ?? ""}</small></span>
                      {permisos.includes("clientes.actualizar") && (
                        <Boton onClick={() => { setPunto({ lat: Number(d.latitud), lng: Number(d.longitud) }); setDirEditor(d); }}>Editar</Boton>
                      )}
                    </li>
                  ))}
                  {!dirsQ.cargando && !dirsQ.filas.length && <li>Sin direcciones registradas.</li>}
                </ul>
              </>
            );
          }
          if (activa === "Crédito") {
            return (
              <>
                {saldosQ.datos && (
                  <Detalles
                    datos={[
                      ["Deuda total", moneda(saldosQ.datos.deudaTotal ?? saldosQ.datos.saldoPendiente ?? 0)],
                      ["Pendiente pedidos", moneda(saldosQ.datos.pendientePedidos ?? 0)],
                    ]}
                  />
                )}
                {credQ.datos && (
                  <Detalles
                    datos={[
                      ["Estado crédito", credQ.datos.estado],
                      ["Límite", moneda(credQ.datos.limite ?? 0)],
                      ["Plazo (días)", String(credQ.datos.plazoDias ?? 0)],
                      ["Condiciones", credQ.datos.condiciones ?? "—"],
                    ]}
                  />
                )}
                {permisos.includes("credito.actualizar") && (
                  <Formulario
                    boton="Guardar crédito"
                    guardar={async v => {
                      await enviar("PUT", `clientes/${cliente.clienteId}/credito`, {
                        estado: v.opcion("estado"),
                        limite: v.numero("limite"),
                        plazoDias: v.numero("plazoDias"),
                        condiciones: v.texto("condiciones") || null,
                      });
                      avisar("Crédito actualizado.");
                      credQ.recargar();
                      saldosQ.recargar();
                    }}
                  >
                    <Lista titulo="Estado" nombre="estado" valor={credQ.datos?.estado ?? "activo"} opciones={[["activo", "Activo"], ["suspendido", "Suspendido"]]} />
                    <Numero titulo="Límite (Bs)" nombre="limite" valor={credQ.datos?.limite ?? 500} decimales />
                    <Numero titulo="Plazo (días)" nombre="plazoDias" valor={credQ.datos?.plazoDias ?? 30} min={1} />
                    <Texto titulo="Condiciones" nombre="condiciones" valor={credQ.datos?.condiciones ?? ""} ancho />
                  </Formulario>
                )}
              </>
            );
          }
          const compras = Array.isArray(histQ.datos?.compras) ? histQ.datos.compras as Record<string, unknown>[] : [];
          const pedidos = Array.isArray(histQ.datos?.pedidos) ? histQ.datos.pedidos as Record<string, unknown>[] : [];
          return (
            <div className={s.dosColumnas}>
              <Seccion titulo="Compras">
                <ul className={s.resumenLineas}>
                  {compras.map((c, i) => (
                    <li key={i}><span>Venta #{String(c.ventaId ?? i + 1)} · {fecha(String(c.fecha ?? ""))}</span><b>{moneda(Number(c.total ?? 0))}</b></li>
                  ))}
                  {!compras.length && <li>Sin compras.</li>}
                </ul>
              </Seccion>
              <Seccion titulo="Pedidos">
                <ul className={s.resumenLineas}>
                  {pedidos.map((p, i) => (
                    <li key={i}><span>Pedido #{String(p.pedidoClienteId ?? p.pedidoId ?? i + 1)} · {String(p.estado ?? "")}</span><b>{p.total !== undefined ? moneda(Number(p.total)) : "—"}</b></li>
                  ))}
                  {!pedidos.length && <li>Sin pedidos.</li>}
                </ul>
              </Seccion>
            </div>
          );
        }}
      </Pestanas>

      {dirEditor && (
        <Dialogo titulo={dirEditor === "nueva" ? "Nueva dirección" : "Editar dirección"} cerrar={() => setDirEditor(null)}>
          <Formulario
            boton="Guardar dirección"
            cancelar={() => setDirEditor(null)}
            guardar={async v => {
              const body = {
                alias: v.texto("alias"),
                direccion: v.texto("direccion"),
                referencias: v.texto("referencias") || null,
                latitud: punto.lat,
                longitud: punto.lng,
                contactoRecepcion: v.texto("contactoRecepcion") || null,
                telefonoRecepcion: v.texto("telefonoRecepcion") || null,
                zonaId: v.texto("zonaId") ? Number(v.texto("zonaId")) : null,
                estado: v.opcion("estado"),
              };
              if (dirEditor === "nueva") {
                await enviar("POST", `clientes/${cliente.clienteId}/direcciones`, body);
              } else {
                await enviar("PUT", `clientes/${cliente.clienteId}/direcciones/${dirEditor.direccionId}`, body);
              }
              setDirEditor(null);
              avisar("Dirección guardada.");
              dirsQ.recargar();
            }}
          >
            <Texto titulo="Alias" nombre="alias" valor={dirEditor === "nueva" ? "" : dirEditor.alias} required />
            <Texto titulo="Dirección" nombre="direccion" valor={dirEditor === "nueva" ? "" : dirEditor.direccion} required />
            <Texto titulo="Referencias" nombre="referencias" valor={dirEditor === "nueva" ? "" : (dirEditor.referencias ?? "")} ancho />
            <Texto titulo="Contacto" nombre="contactoRecepcion" valor={dirEditor === "nueva" ? cliente.razonSocial : (dirEditor.contactoRecepcion ?? "")} />
            <Texto titulo="Teléfono" nombre="telefonoRecepcion" valor={dirEditor === "nueva" ? (cliente.telefono ?? "") : (dirEditor.telefonoRecepcion ?? "")} />
            <Numero titulo="Zona ID (opcional)" nombre="zonaId" valor={dirEditor === "nueva" ? "" : (dirEditor.zonaId ?? "")} required={false} />
            <Lista titulo="Estado" nombre="estado" valor={dirEditor === "nueva" ? "activa" : dirEditor.estado} opciones={[["activa", "Activa"], ["inactiva", "Inactiva"]]} />
            <div className={s.campoMapa}>
              <strong>Ubicación ({punto.lat}, {punto.lng})</strong>
              <Mapa key={`${punto.lat}-${punto.lng}`} descripcion="Ubicación" puntos={[punto]} elegir={setPunto} />
            </div>
          </Formulario>
        </Dialogo>
      )}
      <footer><Boton onClick={cerrar}>Cerrar</Boton></footer>
    </Dialogo>
  );
}
