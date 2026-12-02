"use client";
import { useState } from "react";
import { pedidoCancelable, siguienteEtapa } from "@/negocio/acciones/ventas";
import { estadoPago, saldoDe, tieneLotesVencidos } from "@/negocio/comercial";
import type { Pedido } from "@/negocio/tipos";
import { dia, hoy } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { useNegocio } from "./contexto";
import { fecha, fechaHora, moneda, textoEstado } from "./textos";
import { Boton, Confirmar, Detalles, Historial, Insignia, Seccion, Tabla, type Opcion } from "./ui";
import { Totales } from "./venta-local";
import { DetalleVenta } from "./ventas";
import s from "./gestion.module.css";

const estados = ["confirmado", "en_preparacion", "listo", "listo_retiro", "despachado", "entrega_fallida", "entregado", "retirado", "cancelado"];
const porAtender: Pedido["estado"][] = ["confirmado", "en_preparacion", "listo", "listo_retiro", "entrega_fallida"];

export default function Pedidos() {
  const { estado } = useNegocio();
  const [abierto, setAbierto] = useState(0);
  const cliente = (p: Pedido) => estado.clientes.find(c => c.id === p.clienteId);
  const venta = (p: Pedido) => estado.ventas.find(v => v.id === p.ventaId)!;
  return (
    <>
      <div className={s.indicadores}>
        {porAtender.map(e => <div key={e}><strong>{estado.pedidos.filter(p => p.estado === e).length}</strong><span>{textoEstado(e)}</span></div>)}
      </div>
      <section className={base.surface}>
        <Tabla
          filas={[...estado.pedidos].reverse()} clave={p => p.id} placeholder="Buscar por número, cliente, documento, teléfono o fecha"
          buscar={p => `${p.id} ${cliente(p)?.nombre} ${cliente(p)?.ci} ${cliente(p)?.nit} ${cliente(p)?.telefono} ${fecha(p.fecha)}`}
          filtros={[
            { titulo: "Estado", opciones: estados.map(e => [e, textoEstado(e)] as Opcion), cumple: (p, x) => p.estado === x },
            { titulo: "Entrega", opciones: [["domicilio", "A domicilio"], ["retiro", "Retiro en local"]], cumple: (p, x) => p.modalidad === x },
            { titulo: "Para", opciones: [["hoy", "Hoy"]], cumple: p => p.fechaEntrega === hoy() },
            { titulo: "Recibido", opciones: [["hoy", "Hoy"]], cumple: p => dia(p.fecha) === hoy() },
          ]}
          vacio="Cuando un cliente confirme un pedido en la tienda, aparecerá aquí."
          columnas={[
            { titulo: "Pedido", celda: p => <><strong>#{p.id}</strong><small>{fechaHora(p.fecha)}</small></> },
            { titulo: "Cliente", celda: p => <>{cliente(p)?.nombre}<small>{cliente(p)?.telefono}</small></> },
            { titulo: "Entrega", celda: p => <>{p.modalidad === "retiro" ? "Retiro en local" : p.zona}<small>Para el {fecha(p.fechaEntrega)}</small></> },
            { titulo: "Total", numero: true, celda: p => moneda(venta(p).total) },
            { titulo: "Pago", celda: p => <Insignia estado={estadoPago(estado, venta(p))} /> },
            { titulo: "Estado", celda: p => <Insignia estado={p.estado} /> },
            { titulo: "", celda: p => <Boton onClick={() => setAbierto(p.id)}>Ver pedido</Boton> },
          ]}
        />
      </section>
      {abierto > 0 && <DetallePedido pedidoId={abierto} cerrar={() => setAbierto(0)} />}
    </>
  );
}

const botones: Partial<Record<Pedido["estado"], string>> = {
  en_preparacion: "Empezar a preparar", listo: "Marcar listo para reparto", listo_retiro: "Marcar listo para retirar",
};

function DetallePedido({ pedidoId, cerrar }: { pedidoId: number; cerrar: () => void }) {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [accion, setAccion] = useState<"avanzar" | "retirar" | "cancelar" | "lotes" | "venta" | null>(null);
  const pedido = estado.pedidos.find(p => p.id === pedidoId)!;
  const venta = estado.ventas.find(v => v.id === pedido.ventaId)!;
  const cliente = estado.clientes.find(c => c.id === pedido.clienteId);
  const siguiente = siguienteEtapa(pedido);
  const gestiona = puede("pedidos.gestionar");
  const volver = () => setAccion(null);

  if (accion === "venta") return <DetalleVenta ventaId={venta.id} cerrar={volver} />;
  if (accion === "avanzar" && siguiente) {
    return <Confirmar titulo={botones[siguiente]!} boton={botones[siguiente]!} cerrar={volver}
      detalle={`El pedido #${pedido.id} pasará a «${textoEstado(siguiente)}» y el cliente verá el cambio.`}
      aceptar={async () => { await ejecutar("pedidos.avanzar", { pedidoId, desde: pedido.estado }); avisar("Pedido actualizado."); }} />;
  }
  if (accion === "retirar") {
    return <Confirmar titulo="Entregar en el local" boton="Confirmar retiro" cerrar={volver}
      detalle={<>Confirma que el cliente recibió todos los productos. {saldoDe(estado, venta) > 0 && <b>Saldo: {moneda(saldoDe(estado, venta))}. Debe estar pagado o cubierto por su crédito.</b>}</>}
      aceptar={async () => { await ejecutar("pedidos.retirar", { pedidoId }); avisar("Retiro registrado y venta confirmada."); }} />;
  }
  if (accion === "cancelar") {
    return <Confirmar titulo="Cancelar pedido" boton="Cancelar pedido" peligro motivo="Motivo de la cancelación" cerrar={volver}
      detalle="Se cancelará la venta y se liberarán los productos. Los pagos confirmados quedarán pendientes de reembolso."
      aceptar={async motivo => { await ejecutar("pedidos.cancelar", { pedidoId, motivo }); avisar("Pedido cancelado."); }} />;
  }
  if (accion === "lotes") {
    return <Confirmar titulo="Reasignar lotes" boton="Buscar otros lotes" cerrar={volver}
      detalle="Se liberarán los lotes actuales y se reservarán otros sin vencer. Si no alcanza el stock, no cambiará nada."
      aceptar={async () => { await ejecutar("pedidos.reasignarLotes", { ventaId: venta.id }); avisar("Lotes reasignados."); }} />;
  }
  return (
    <Dialogo titulo={`Pedido #${pedido.id}`} cerrar={cerrar}>
      <div className={base.actions}><Insignia estado={pedido.estado} /><Insignia estado={estadoPago(estado, venta)}>Pago: {textoEstado(estadoPago(estado, venta)).toLowerCase()}</Insignia></div>
      {venta.estado === "pendiente" && tieneLotesVencidos(estado, venta) && (
        <div className={base.error} role="alert">Este pedido tiene un lote vencido y no se puede entregar. {gestiona && <Boton onClick={() => setAccion("lotes")}>Reasignar lotes</Boton>}</div>
      )}
      <Detalles datos={[
        ["Cliente", cliente?.nombre], ["Teléfono", cliente?.telefono],
        ["Entrega", pedido.modalidad === "retiro" ? "Retiro en el local" : `A domicilio · ${pedido.zona}`], ["Para el", fecha(pedido.fechaEntrega)],
        ...(pedido.destino ? [
          ["Dirección", pedido.destino.direccion], ["Referencias", pedido.destino.referencias],
          ["Recibe", `${pedido.destino.contacto} · ${pedido.destino.telefono}`],
        ] as const : []),
        ["Observaciones", pedido.observaciones],
      ]} />
      <Seccion titulo="Productos" accion={puede("ventas.leer") && <Boton onClick={() => setAccion("venta")}>Ver venta y pagos</Boton>}>
        <ul className={s.resumenLineas}>{venta.lineas.map(l => <li key={l.productoId}><span>{l.cantidad} × {l.nombre}<small>{l.presentacion}</small></span><b>{moneda(l.cantidad * l.precio)}</b></li>)}</ul>
        <Totales {...venta} />
      </Seccion>
      <Seccion titulo="Historial"><Historial cambios={pedido.historial} /></Seccion>
      {pedido.estado === "listo" && <p className={base.notice}>Siguiente paso: agregar este pedido a un recorrido en «Reparto».</p>}
      {pedido.estado === "entrega_fallida" && <p className={base.notice}>Siguiente paso: cerrar el recorrido y resolver la entrega en «Reparto».</p>}
      {gestiona && pedidoCancelable(pedido) && (
        <footer>
          <Boton tipo="peligro" onClick={() => setAccion("cancelar")}>Cancelar pedido</Boton>
          {siguiente && <Boton tipo="principal" onClick={() => setAccion("avanzar")}>{botones[siguiente]}</Boton>}
          {pedido.estado === "listo_retiro" && <Boton tipo="principal" onClick={() => setAccion("retirar")}>Entregar al cliente</Boton>}
        </footer>
      )}
    </Dialogo>
  );
}
