"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { pedidoCancelable } from "@/negocio/acciones/ventas";
import { enRevision, estadoPago, pagosDe, saldoDe } from "@/negocio/comercial";
import type { Cliente, Estado, Pedido } from "@/negocio/tipos";
import { redondear } from "@/negocio/util";
import base from "../../../panel/centro.module.css";
import Dialogo from "../../../panel/dialogo";
import { useNegocio } from "../../../panel/gestion/contexto";
import { SubirImagen } from "../../../panel/gestion/imagen";
import { fecha, fechaHora, medios, moneda, textoEstado } from "../../../panel/gestion/textos";
import { Boton, Confirmar, Formulario, Insignia, Numero } from "../../../panel/gestion/ui";
import { Totales } from "../../../panel/gestion/venta-local";
import { HojaComprobante } from "../../../panel/gestion/ventas";
import { useCarrito } from "../../../tienda/carrito";
import ZonaCliente from "../../zona-cliente";
import s from "../../cliente.module.css";

type Etapa = readonly [estado: Pedido["estado"], texto: string];
const etapas: Record<Pedido["modalidad"], readonly Etapa[]> = {
  domicilio: [["confirmado", "Recibido"], ["en_preparacion", "Preparando"], ["listo", "Listo"], ["despachado", "En reparto"], ["entregado", "Entregado"]],
  retiro: [["confirmado", "Recibido"], ["en_preparacion", "Preparando"], ["listo_retiro", "Listo para retirar"], ["retirado", "Retirado"]],
};

export default function Seguimiento({ id, nuevo }: { id: number; nuevo: boolean }) {
  return (
    <ZonaCliente titulo={`Pedido #${id}`} detalle="Aquí verás cada cambio de tu pedido.">
      {(cliente, estado) => {
        const pedido = estado.pedidos.find(p => p.id === id && p.clienteId === cliente.id);
        if (pedido) return <DetallePedido cliente={cliente} estado={estado} pedido={pedido} nuevo={nuevo} />;
        return <section className={s.vacio}><h2>No encontramos este pedido</h2><p>Puede pertenecer a otra cuenta.</p><Link className={s.boton} href="/demo/pedidos">Ver mis pedidos</Link></section>;
      }}
    </ZonaCliente>
  );
}

function DetallePedido({ cliente, estado, pedido, nuevo }: { cliente: Cliente; estado: Estado; pedido: Pedido; nuevo: boolean }) {
  const { ejecutar, avisar } = useNegocio();
  const { agregar } = useCarrito();
  const [ventana, setVentana] = useState<"cancelar" | "pagar" | "comprobante" | null>(null);
  const [imagen, setImagen] = useState("");
  const venta = estado.ventas.find(v => v.id === pedido.ventaId)!;
  const entrega = estado.entregas.findLast(e => e.pedidoId === pedido.id);
  const comprobante = estado.comprobantes.find(c => c.ventaId === venta.id);
  const reembolsos = estado.reembolsos.filter(r => r.ventaId === venta.id);
  const revision = enRevision(estado, venta.id);
  const porPagar = redondear(saldoDe(estado, venta) - revision);
  const lista = etapas[pedido.modalidad];
  // Si falla la entrega, el avance queda en «En reparto» hasta resolverla.
  const actual = lista.findIndex(([e]) => e === (pedido.estado === "entrega_fallida" ? "despachado" : pedido.estado));
  const detenido = pedido.estado === "cancelado" || pedido.estado === "entrega_fallida";
  const cambio = pedido.historial.at(-1);
  const reprogramado = pedido.estado === "listo" && entrega?.estado === "fallida";

  function repetir() {
    const agregados = venta.lineas.filter(l => agregar(l.productoId, l.cantidad)).length;
    avisar(agregados === venta.lineas.length ? "Agregamos todo al carrito." : `Agregamos ${agregados} de ${venta.lineas.length} productos. Los demás no tienen stock suficiente.`);
  }

  return (
    <div className={s.seguimiento}>
      {nuevo && pedido.estado === "confirmado" && (
        <section className={s.celebracion} role="status">
          <div className={s.gota} aria-hidden="true"><span>✓</span><i /><i /><i /></div>
          <h2>¡Pedido confirmado!</h2>
          <p>Gracias, {cliente.nombre.split(" ")[0]}. Ya reservamos tus productos.</p>
        </section>
      )}

      <section className={s.bloque}>
        <div className={s.titular}><h2>{textoEstado(pedido.estado)}</h2><Insignia estado={pedido.estado} /></div>
        {pedido.estado !== "cancelado" && (
          <ol className={s.ruta} data-detenido={detenido || undefined} style={{ "--avance": actual / (lista.length - 1) } as React.CSSProperties}>
            {lista.map(([id, texto], i) => <li key={id} data-listo={i <= actual || undefined} aria-current={i === actual ? "step" : undefined}><b>{i < actual || i === lista.length - 1 && i === actual ? "✓" : i + 1}</b><span>{texto}</span></li>)}
          </ol>
        )}
        {pedido.estado === "despachado" && entrega && (
          <p className={s.nota}>{{ asignada: "Tu pedido ya salió y está en la ruta de entrega.", en_camino: "El repartidor va camino a tu dirección.", en_atencion: "El repartidor llegó a tu dirección.", entregada: "", fallida: "" }[entrega.estado]}</p>
        )}
        {pedido.estado === "entrega_fallida" && <p className={base.error}>No pudimos entregar tu pedido. El equipo lo revisará y aquí verás la solución.</p>}
        {reprogramado && <p className={s.nota}>Intentaremos entregarlo otra vez. Fecha prevista: {fecha(pedido.fechaEntrega)}.</p>}
        {pedido.estado === "cancelado" && cambio && <p className={s.nota}>Se canceló el {fechaHora(cambio.fecha)}.</p>}
      </section>

      <div className={s.columnas}>
        <section className={s.bloque}>
          <h2>Productos</h2>
          <ul className={s.productos}>
            {venta.lineas.map(l => {
              const foto = estado.productos.find(p => p.id === l.productoId)?.imagen;
              return (
                <li key={l.productoId}>
                  <span>{foto && <Image src={foto} alt="" fill sizes="80px" quality={90} unoptimized={foto.startsWith("data:")} />}</span>
                  <div><strong>{l.nombre}</strong><small>{l.presentacion}</small><small>{l.cantidad} × {moneda(l.precio)}</small></div>
                  <b>{moneda(l.cantidad * l.precio)}</b>
                </li>
              );
            })}
          </ul>
          <Totales {...venta} />
          <Boton onClick={repetir}>Volver a pedir</Boton>
        </section>

        <div className={s.lateral}>
          <section className={s.bloque}>
            <h2>{pedido.modalidad === "domicilio" ? "Entrega" : "Retiro"}</h2>
            <p>{pedido.destino ? <>{pedido.destino.direccion}<small>{pedido.destino.referencias}</small><small>Recibe {pedido.destino.contacto} · {pedido.destino.telefono}</small></> : "En el local"}</p>
            <p><strong>Fecha prevista:</strong> {fecha(pedido.fechaEntrega)}</p>
          </section>
          <section className={s.bloque}>
            <div className={s.titular}><h2>Pago</h2><Insignia estado={estadoPago(estado, venta)} /></div>
            {pagosDe(estado, venta.id).map(p => <p key={p.id}><strong>{medios[p.medio]} · {moneda(p.importe)}</strong> <Insignia estado={p.estado}>{p.estado === "pendiente" ? "En revisión" : undefined}</Insignia>{p.motivoRechazo && <small>{p.motivoRechazo}</small>}</p>)}
            {reembolsos.map(r => <p key={r.id}>{r.estado === "completado" ? "Te devolvimos" : "Por devolverte"}: <strong>{moneda(r.importe)}</strong></p>)}
            {venta.vencimientoPago && saldoDe(estado, venta) > 0 && <p>Tienes hasta el {fecha(venta.vencimientoPago)} para pagar.</p>}
            {revision > 0 && <p className={s.nota}>Estamos revisando tu comprobante. El saldo cambiará cuando se confirme.</p>}
            {porPagar > 0 && <><p>Falta pagar: <strong>{moneda(porPagar)}</strong></p><Boton onClick={() => setVentana("pagar")}>Enviar comprobante QR</Boton></>}
            {comprobante && <Boton onClick={() => setVentana("comprobante")}>Ver comprobante</Boton>}
          </section>
          <section className={s.bloque}>
            <h2>Historial</h2>
            {/* El cliente ve sus estados, no los responsables ni las notas internas. */}
            <ol className={s.historial}>{[...pedido.historial].reverse().map((h, i) => <li key={i}><strong>{textoEstado(h.estado)}</strong><small>{fechaHora(h.fecha)}</small></li>)}</ol>
          </section>
          {pedidoCancelable(pedido) && <Boton tipo="peligro" onClick={() => setVentana("cancelar")}>Cancelar pedido</Boton>}
        </div>
      </div>

      {ventana === "cancelar" && (
        <Confirmar titulo="Cancelar mi pedido" boton="Sí, cancelar" peligro motivo="¿Por qué quieres cancelarlo?" cerrar={() => setVentana(null)}
          detalle="Se liberarán tus productos. Si ya se confirmó un pago, quedará pendiente de reembolso."
          aceptar={async motivo => { await ejecutar("pedidos.cancelarPropio", { pedidoId: pedido.id, motivo }); avisar("Tu pedido fue cancelado."); }} />
      )}
      {ventana === "pagar" && (
        <Dialogo titulo="Enviar comprobante QR" cerrar={() => setVentana(null)}>
          <Formulario boton="Enviar para revisión" cancelar={() => setVentana(null)} guardar={async v => {
            await ejecutar("pagos.registrarPropio", { ventaId: venta.id, importe: v.numero("importe"), medio: "qr", comprobante: imagen });
            setImagen("");
            setVentana(null);
            avisar("Comprobante enviado para revisión.");
          }}>
            <p className={s.nota}>Esta versión no procesa pagos. Sube una imagen del comprobante.</p>
            <Numero titulo="Importe (Bs)" nombre="importe" valor={porPagar} max={porPagar} decimales />
            <SubirImagen titulo="Comprobante QR" valor={imagen} cambiar={setImagen} />
          </Formulario>
        </Dialogo>
      )}
      {ventana === "comprobante" && comprobante && (
        <Dialogo titulo={comprobante.numero} cerrar={() => setVentana(null)}>
          <HojaComprobante comprobante={comprobante} />
          <footer><Boton tipo="principal" onClick={() => window.print()}>Imprimir o guardar en PDF</Boton></footer>
        </Dialogo>
      )}
    </div>
  );
}
