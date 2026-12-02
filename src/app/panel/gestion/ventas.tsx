"use client";
import { useState } from "react";
import { enRevision, estadoPago, pagadoDe, pagosDe, saldoDe } from "@/negocio/comercial";
import type { Cliente, Comprobante, MedioPago, Pago, Reembolso, Venta } from "@/negocio/tipos";
import { dia, hoy, redondear } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { CamposCobro, leerCobro, opcionesMedio } from "./cobro";
import { useNegocio } from "./contexto";
import { Foto } from "./imagen";
import { fecha, fechaHora, medios, moneda } from "./textos";
import { Boton, Confirmar, Detalles, Formulario, Insignia, Lista, Numero, Pestanas, Seccion, Tabla, Texto } from "./ui";
import { Totales } from "./venta-local";
import s from "./gestion.module.css";

export default function Ventas() {
  const { estado } = useNegocio();
  const pendientes = estado.pagos.filter(p => p.estado === "pendiente").length;
  const reembolsos = estado.reembolsos.filter(r => r.estado === "pendiente").length;
  return (
    <section className={base.surface}>
      {(pendientes > 0 || reembolsos > 0) && (
        <p className={base.notice}>Por resolver: {pendientes} pagos QR y {reembolsos} reembolsos.</p>
      )}
      <Pestanas opciones={["Ventas", "Pagos QR", "Reembolsos", "Comprobantes"]}>
        {activa => ({ Ventas: <ListaVentas />, "Pagos QR": <PagosQr />, Reembolsos: <Reembolsos />, Comprobantes: <Comprobantes /> })[activa]}
      </Pestanas>
    </section>
  );
}

function ListaVentas() {
  const { estado } = useNegocio();
  const [abierta, setAbierta] = useState(0);
  const nombre = (v: Venta) => estado.clientes.find(c => c.id === v.clienteId)?.nombre ?? v.nombreComprobante;
  return (
    <>
      <Tabla
        filas={[...estado.ventas].reverse()} clave={v => v.id}
        placeholder="Buscar por número, cliente, documento, teléfono o fecha"
        buscar={v => {
          const c = estado.clientes.find(x => x.id === v.clienteId);
          return `${v.id} ${nombre(v)} ${c?.ci} ${c?.nit} ${c?.telefono} ${v.nit} ${fecha(v.fecha)}`;
        }}
        filtros={[
          { titulo: "Estado", opciones: [["pendiente", "Pendiente"], ["confirmada", "Confirmada"], ["cancelada", "Cancelada"]], cumple: (v, x) => v.estado === x },
          { titulo: "Pago", opciones: [["pendiente", "Pendiente"], ["parcial", "Parcial"], ["pagado", "Pagado"]], cumple: (v, x) => estadoPago(estado, v) === x },
          { titulo: "Origen", opciones: [["web", "Pedido web"], ["local", "Venta local"]], cumple: (v, x) => (x === "web") === !!v.pedidoId },
          { titulo: "Fecha", opciones: [["hoy", "Hoy"]], cumple: v => dia(v.fecha) === hoy() },
        ]}
        vacio="Las ventas del local y los pedidos web aparecerán aquí."
        columnas={[
          { titulo: "Venta", celda: v => <><strong>#{v.id}</strong><small>{v.pedidoId ? `Pedido #${v.pedidoId}` : "Venta local"}</small></> },
          { titulo: "Cliente", celda: nombre },
          { titulo: "Fecha", celda: v => fecha(v.fecha) },
          { titulo: "Total", numero: true, celda: v => <><strong>{moneda(v.total)}</strong>{saldoDe(estado, v) > 0 && <small>Debe {moneda(saldoDe(estado, v))}</small>}</> },
          { titulo: "Estado", celda: v => <Insignia estado={v.estado} /> },
          { titulo: "Pago", celda: v => <Insignia estado={estadoPago(estado, v)} /> },
          { titulo: "", celda: v => <Boton onClick={() => setAbierta(v.id)}>Ver venta</Boton> },
        ]}
      />
      {abierta > 0 && <DetalleVenta ventaId={abierta} cerrar={() => setAbierta(0)} />}
    </>
  );
}

/** Detalle de la venta. También se abre desde Pedidos y Clientes. */
export function DetalleVenta({ ventaId, cerrar }: { ventaId: number; cerrar: () => void }) {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [accion, setAccion] = useState<"pagar" | "confirmar" | "cancelar" | null>(null);
  const [comprobante, setComprobante] = useState("");
  const venta = estado.ventas.find(v => v.id === ventaId)!;
  const saldo = saldoDe(estado, venta);
  const revision = enRevision(estado, venta.id);
  const porCubrir = redondear(saldo - revision);
  const local = !venta.pedidoId && venta.estado === "pendiente" && puede("ventas.gestionar");

  if (accion === "pagar") {
    return (
      <Dialogo titulo={`Registrar pago de la venta #${venta.id}`} cerrar={() => setAccion(null)}>
        <Formulario boton="Registrar pago" cancelar={() => setAccion(null)} guardar={async v => {
          await ejecutar("pagos.registrar", { ventaId: venta.id, ...leerCobro(v, comprobante) });
          setComprobante("");
          setAccion(null);
          avisar("Pago registrado.");
        }}>
          <CamposCobro importe={porCubrir} comprobante={comprobante} cambiarComprobante={setComprobante} />
        </Formulario>
      </Dialogo>
    );
  }
  if (accion === "confirmar") {
    return <Confirmar titulo="Confirmar venta" boton="Confirmar y entregar" cerrar={() => setAccion(null)}
      detalle="Los productos saldrán del inventario y se generará un comprobante. Esta acción no se puede repetir."
      aceptar={async () => { await ejecutar("ventas.confirmar", { ventaId: venta.id }); avisar("Venta confirmada."); }} />;
  }
  if (accion === "cancelar") {
    return <Confirmar titulo="Cancelar venta" boton="Cancelar venta" peligro motivo="Motivo de la cancelación" cerrar={() => setAccion(null)}
      detalle="Se liberarán los productos reservados. Los pagos confirmados quedarán pendientes de reembolso."
      aceptar={async motivo => { await ejecutar("ventas.cancelar", { ventaId: venta.id, motivo }); avisar("Venta cancelada."); }} />;
  }
  return (
    <Dialogo titulo={`Venta #${venta.id}`} cerrar={cerrar}>
      <div className={base.actions}><Insignia estado={venta.estado} /><Insignia estado={estadoPago(estado, venta)} /></div>
      <Detalles datos={[
        ["Cliente", estado.clientes.find(c => c.id === venta.clienteId)?.nombre ?? "Sin identificar"],
        ["Fecha", fechaHora(venta.fecha)], ["Comprobante a nombre de", venta.nombreComprobante], ["NIT", venta.nit],
        ["Forma de venta", venta.condicion === "credito" ? "A crédito" : "Al contado"], ["Vencimiento", fecha(venta.vencimientoPago)],
        ["Pagado", moneda(pagadoDe(estado, venta.id))], ["Saldo", moneda(saldo)],
      ]} />
      <Seccion titulo="Productos">
        <ul className={s.resumenLineas}>{venta.lineas.map(l => <li key={l.productoId}><span>{l.cantidad} × {l.nombre}<small>{l.presentacion}</small></span><b>{moneda(l.cantidad * l.precio)}</b></li>)}</ul>
        <Totales {...venta} />
      </Seccion>
      {venta.cuotas.length > 0 && (
        <Seccion titulo="Plan de pagos">
          <ul className={s.resumenLineas}>{venta.cuotas.map(c => <li key={c.numero}><span>Cuota {c.numero}<small>Vence el {fecha(c.vence)}</small></span><b>{moneda(c.importe)}</b></li>)}</ul>
        </Seccion>
      )}
      <Seccion titulo="Pagos" accion={puede("pagos.registrar") && porCubrir > 0 && <Boton tipo="principal" onClick={() => setAccion("pagar")}>+ Registrar pago</Boton>}>
        {revision > 0 && <p className={base.notice}>{moneda(revision)} en revisión. Todavía no reduce el saldo.</p>}
        <ul className={s.resumenLineas}>
          {pagosDe(estado, venta.id).map(p => <li key={p.id}><span>{medios[p.medio]} · {fechaHora(p.fecha)}<small>{p.responsable}{p.motivoRechazo && ` · Rechazado: ${p.motivoRechazo}`}</small></span><span><Insignia estado={p.estado} /> <b>{moneda(p.importe)}</b></span></li>)}
        </ul>
        {!pagosDe(estado, venta.id).length && <p>Todavía no hay pagos.</p>}
      </Seccion>
      {local && <footer><Boton tipo="peligro" onClick={() => setAccion("cancelar")}>Cancelar venta</Boton><Boton tipo="principal" onClick={() => setAccion("confirmar")}>Confirmar y entregar</Boton></footer>}
    </Dialogo>
  );
}

function PagosQr() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [revision, setRevision] = useState<{ pago: Pago; aprobar: boolean } | null>(null);
  return (
    <>
      <Tabla
        filas={estado.pagos.filter(p => p.estado === "pendiente")} clave={p => p.id} vacio="No hay comprobantes QR por revisar."
        columnas={[
          { titulo: "Comprobante", celda: p => <a href={p.comprobante} download={`comprobante-qr-${p.id}`} title="Descargar para verlo completo"><Foto src={p.comprobante} alt={`Comprobante QR del pago ${p.id}`} lado={72} /></a> },
          { titulo: "Venta", celda: p => <><strong>#{p.ventaId}</strong><small>Enviado por {p.responsable}</small></> },
          { titulo: "Fecha", celda: p => fechaHora(p.fecha) },
          { titulo: "Importe", numero: true, celda: p => moneda(p.importe) },
          { titulo: "", celda: p => puede("pagos.revisar") && <div className={base.actions}><Boton tipo="peligro" onClick={() => setRevision({ pago: p, aprobar: false })}>Rechazar</Boton><Boton tipo="principal" onClick={() => setRevision({ pago: p, aprobar: true })}>Confirmar</Boton></div> },
        ]}
      />
      {revision && (
        <Confirmar
          titulo={revision.aprobar ? "Confirmar pago QR" : "Rechazar pago QR"} boton={revision.aprobar ? "Confirmar pago" : "Rechazar pago"}
          peligro={!revision.aprobar} motivo={revision.aprobar ? undefined : "Motivo del rechazo"} cerrar={() => setRevision(null)}
          detalle={revision.aprobar ? `Comprueba que ${moneda(revision.pago.importe)} llegó a la cuenta. Al confirmar, se reducirá el saldo de la venta.` : "El pago no reducirá el saldo. El cliente podrá enviar otro comprobante."}
          aceptar={async motivo => {
            await ejecutar("pagos.revisar", { pagoId: revision.pago.id, aprobar: revision.aprobar, motivo });
            avisar(revision.aprobar ? "Pago QR confirmado." : "Pago QR rechazado.");
          }}
        />
      )}
    </>
  );
}

function Reembolsos() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [abierto, setAbierto] = useState<Reembolso | null>(null);
  return (
    <>
      <Tabla
        filas={[...estado.reembolsos].reverse()} clave={r => r.id} vacio="No hay reembolsos."
        filtros={[{ titulo: "Estado", opciones: [["pendiente", "Pendiente"], ["completado", "Completado"]], cumple: (r, x) => r.estado === x }]}
        columnas={[
          { titulo: "Origen", celda: r => <><strong>Pago #{r.pagoId}</strong><small>{r.pedidoId ? `Pedido #${r.pedidoId}` : `Venta #${r.ventaId}`}</small></> },
          { titulo: "Fecha", celda: r => fecha(r.fecha) },
          { titulo: "Medio", celda: r => medios[r.medio] },
          { titulo: "Responsable", celda: r => r.responsable },
          { titulo: "Importe", numero: true, celda: r => moneda(r.importe) },
          { titulo: "Estado", celda: r => <Insignia estado={r.estado} /> },
          { titulo: "", celda: r => r.estado === "pendiente" && puede("reembolsos.gestionar") && <Boton tipo="principal" onClick={() => setAbierto(r)}>Registrar devolución</Boton> },
        ]}
      />
      {abierto && (
        <Dialogo titulo="Registrar reembolso" cerrar={() => setAbierto(null)}>
          <Formulario boton="Confirmar reembolso" cancelar={() => setAbierto(null)} guardar={async v => {
            await ejecutar("reembolsos.completar", { reembolsoId: abierto.id, importe: v.numero("importe"), medio: v.opcion<MedioPago>("medio") });
            setAbierto(null);
            avisar("Reembolso registrado.");
          }}>
            <p className={s.consecuencia}>Confirma solo después de devolver el dinero. Si devuelves una parte, el resto seguirá pendiente.</p>
            <Numero titulo="Importe devuelto (Bs)" nombre="importe" valor={abierto.importe} decimales />
            <Lista titulo="Medio" nombre="medio" valor={abierto.medio} opciones={opcionesMedio} />
          </Formulario>
        </Dialogo>
      )}
    </>
  );
}

function Comprobantes() {
  const { estado } = useNegocio();
  const [abierto, setAbierto] = useState(0);
  const comprobante = estado.comprobantes.find(c => c.id === abierto);
  return (
    <>
      <Tabla
        filas={[...estado.comprobantes].reverse()} clave={c => c.id} placeholder="Buscar por número, nombre, NIT o fecha"
        buscar={c => `${c.numero} ${c.nombre} ${c.nit} ${fecha(c.fecha)}`} vacio="Se genera un comprobante al confirmar cada venta."
        columnas={[
          { titulo: "Número", celda: c => <><strong>{c.numero}</strong><small>Venta #{c.ventaId}</small></> },
          { titulo: "Nombre", celda: c => <>{c.nombre}<small>{c.nit ? `NIT ${c.nit}` : "Sin NIT"}</small></> },
          { titulo: "Fecha", celda: c => fecha(c.fecha) },
          { titulo: "Total", numero: true, celda: c => moneda(c.total) },
          { titulo: "Envío", celda: c => (c.envios.length ? <Insignia estado={c.envios.at(-1)!.resultado} /> : "Sin enviar") },
          { titulo: "", celda: c => <Boton onClick={() => setAbierto(c.id)}>Abrir</Boton> },
        ]}
      />
      {comprobante && <VerComprobante comprobante={comprobante} cerrar={() => setAbierto(0)} />}
    </>
  );
}

export function HojaComprobante({ comprobante: c }: { comprobante: Comprobante }) {
  return (
    <article className={s.comprobante} data-imprimir>
      <header><div><strong>Bajo Cero</strong><span>Agua de mesa y derivados</span></div><div><b>{c.numero}</b><span>{fechaHora(c.fecha)}</span></div></header>
      <p className={s.sinValidez}>Sin validez fiscal</p>
      <Detalles datos={[["Nombre", c.nombre], ["NIT", c.nit || "Sin NIT"], ["Venta", `#${c.ventaId}`], ["Pago al emitir", c.estadoPago]]} />
      <ul className={s.resumenLineas}>{c.lineas.map(l => <li key={l.productoId}><span>{l.cantidad} × {l.nombre}<small>{l.presentacion} · {moneda(l.precio)} c/u{l.descuento > 0 && ` · Descuento ${moneda(l.descuento)}`}</small></span><b>{moneda(l.cantidad * l.precio - l.descuento)}</b></li>)}</ul>
      <Totales {...c} promociones={[]} />
    </article>
  );
}

function VerComprobante({ comprobante, cerrar }: { comprobante: Comprobante; cerrar: () => void }) {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const cliente = estado.clientes.find(c => c.id === estado.ventas.find(v => v.id === comprobante.ventaId)?.clienteId);
  const [canal, setCanal] = useState<Cliente["canal"]>(cliente?.canal ?? "correo");
  return (
    <Dialogo titulo={comprobante.numero} cerrar={cerrar}>
      <HojaComprobante comprobante={comprobante} />
      <div className={base.actions}><Boton tipo="principal" onClick={() => window.print()}>Imprimir o guardar en PDF</Boton></div>
      {puede("comprobantes.enviar") && (
        <Seccion titulo="Enviar al cliente">
          <p className={base.notice}>El envío por correo y WhatsApp se activará al conectar el servicio de mensajes. Por ahora se registra el intento.</p>
          <Formulario key={canal} boton={comprobante.envios.length ? "Volver a enviar" : "Registrar envío"} guardar={async v => {
            const valido = await ejecutar("comprobantes.enviar", { comprobanteId: comprobante.id, canal, destino: v.texto("destino") });
            avisar(valido ? "Envío registrado." : "Envío fallido. Corrige el destino y vuelve a intentarlo.");
          }}>
            <Lista titulo="Canal" nombre="canal" valor={canal} opciones={[["correo", "Correo"], ["whatsapp", "WhatsApp"]]} onChange={e => setCanal(e.target.value as Cliente["canal"])} />
            <Texto titulo={canal === "correo" ? "Correo" : "Número de WhatsApp"} nombre="destino" valor={canal === "correo" ? cliente?.correo : cliente?.telefono} required />
          </Formulario>
          <ul className={s.resumenLineas}>{comprobante.envios.map((e, i) => <li key={i}><span>{e.destino}<small>{fechaHora(e.fecha)}</small></span><Insignia estado={e.resultado} /></li>)}</ul>
        </Seccion>
      )}
    </Dialogo>
  );
}
