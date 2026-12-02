"use client";
import { useState } from "react";
import { impedimentoVehiculo, pedidosParaReparto, pesoPedido } from "@/negocio/acciones/reparto";
import { enRevision, pendientePrestamo, saldoDe } from "@/negocio/comercial";
import type { Entrega, Pedido, Recorrido } from "@/negocio/tipos";
import { hoy, redondear, sumar } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { CamposCobro, leerCobro, opcionesMedio } from "./cobro";
import { useNegocio } from "./contexto";
import Mapa from "./mapa";
import { condiciones } from "./prestamos";
import { fecha, moneda, numero, textoEstado } from "./textos";
import { Area, Boton, Confirmar, Detalles, Formulario, Historial, Insignia, Lista, Numero, Seccion, Tabla, Texto, type Opcion } from "./ui";
import s from "./gestion.module.css";

function useReparto() {
  const negocio = useNegocio();
  const { estado } = negocio;
  return {
    ...negocio,
    equipoDe(asignacionId: number) {
      const asignacion = estado.asignaciones.find(a => a.id === asignacionId);
      return {
        vehiculo: estado.vehiculos.find(v => v.id === asignacion?.vehiculoId)!,
        repartidor: estado.repartidores.find(r => r.id === asignacion?.repartidorId)!,
      };
    },
    pedidoDe: (id: number) => estado.pedidos.find(p => p.id === id)!,
    clienteDe: (pedido: Pedido) => estado.clientes.find(c => c.id === pedido.clienteId)!,
    ventaDe: (pedido: Pedido) => estado.ventas.find(v => v.id === pedido.ventaId)!,
  };
}

export default function Reparto() {
  const { estado, puede, equipoDe } = useReparto();
  const [nuevo, setNuevo] = useState(false);
  const [abierto, setAbierto] = useState(0);
  const [resolver, setResolver] = useState<Entrega | null>(null);
  const listos = pedidosParaReparto(estado);
  const fallidas = estado.entregas.filter(e => e.estado === "fallida" && !e.resolucion);
  const cerrado = (e: Entrega) => estado.recorridos.find(r => r.id === e.recorridoId)?.estado === "cerrado";
  return (
    <>
      <div className={s.indicadores}>
        <div><strong>{listos.length}</strong><span>Pedidos para salir</span></div>
        <div><strong>{estado.recorridos.filter(r => r.estado === "en_ruta").length}</strong><span>Recorridos en ruta</span></div>
        <div><strong>{fallidas.length}</strong><span>Entregas por resolver</span></div>
      </div>
      {fallidas.length > 0 && (
        <section className={base.surface}>
          <h2>Entregas fallidas por resolver</h2>
          <ul className={s.resumenLineas}>
            {fallidas.map(e => (
              <li key={e.id}>
                <span><b>Pedido #{e.pedidoId}</b><small>{e.historial.at(-1)?.nota}</small></span>
                {cerrado(e)
                  ? puede("reparto.planificar") && <Boton tipo="principal" onClick={() => setResolver(e)}>Resolver</Boton>
                  : <Boton onClick={() => setAbierto(e.recorridoId)}>Primero cierra el recorrido</Boton>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={base.surface}>
        <Tabla
          filas={[...estado.recorridos].reverse()} clave={r => r.id} placeholder="Buscar por recorrido, placa, repartidor o pedido"
          buscar={r => `${r.id} ${equipoDe(r.asignacionId).vehiculo.placa} ${equipoDe(r.asignacionId).repartidor.nombre} ${r.pedidos.join(" ")} ${fecha(r.fecha)}`}
          filtros={[
            { titulo: "Estado", opciones: ["planificado", "en_ruta", "cerrado", "cancelado"].map(e => [e, textoEstado(e)] as Opcion), cumple: (r, x) => r.estado === x },
            { titulo: "Fecha", opciones: [["hoy", "Hoy"]], cumple: r => r.fecha === hoy() },
          ]}
          accion={puede("reparto.planificar") && <Boton tipo="principal" disabled={!listos.length} title={listos.length ? undefined : "No hay pedidos listos para reparto"} onClick={() => setNuevo(true)}>+ Planificar recorrido</Boton>}
          vacio="Cuando un pedido esté listo para reparto, podrás planificar su recorrido."
          columnas={[
            { titulo: "Recorrido", celda: r => <><strong>#{r.id}</strong><small>{fecha(r.fecha)}</small></> },
            { titulo: "Equipo", celda: r => <>{equipoDe(r.asignacionId).repartidor.nombre}<small>{equipoDe(r.asignacionId).vehiculo.placa}</small></> },
            { titulo: "Paradas", numero: true, celda: r => r.pedidos.length },
            { titulo: "Distancia", numero: true, celda: r => <>{numero(r.distanciaKm)} km<small>En línea recta</small></> },
            { titulo: "Estado", celda: r => <Insignia estado={r.estado} /> },
            { titulo: "", celda: r => <Boton onClick={() => setAbierto(r.id)}>Ver recorrido</Boton> },
          ]}
        />
      </section>
      {nuevo && <Planificar cerrar={() => setNuevo(false)} />}
      {abierto > 0 && <DetalleRecorrido recorridoId={abierto} cerrar={() => setAbierto(0)} />}
      {resolver && <Resolver entrega={resolver} cerrar={() => setResolver(null)} />}
    </>
  );
}

function Planificar({ cerrar }: { cerrar: () => void }) {
  const { estado, ejecutar, avisar, equipoDe, clienteDe } = useReparto();
  const equipos = estado.asignaciones.filter(a => !a.fin && !impedimentoVehiculo(equipoDe(a.id).vehiculo) &&
    !estado.recorridos.some(r => r.asignacionId === a.id && (r.estado === "planificado" || r.estado === "en_ruta")));
  const [asignacionId, setAsignacionId] = useState(equipos[0]?.id ?? 0);
  const [elegidos, setElegidos] = useState<number[]>([]);
  const listos = pedidosParaReparto(estado);
  const peso = redondear(sumar(listos.filter(p => elegidos.includes(p.id)), p => pesoPedido(estado, p)));
  const capacidad = asignacionId ? equipoDe(asignacionId).vehiculo.capacidad : 0;
  return (
    <Dialogo titulo="Planificar recorrido" cerrar={cerrar}>
      {!equipos.length ? <p className={base.notice}>No hay vehículos con repartidor disponibles. Revísalos en «Vehículos y repartidores».</p> : (
        <Formulario boton="Crear recorrido" cancelar={cerrar} guardar={async v => {
          await ejecutar("recorridos.crear", { asignacionId, fecha: v.texto("fecha"), pedidos: elegidos });
          cerrar();
          avisar("Recorrido creado con un orden sugerido. Puedes cambiarlo antes de salir.");
        }}>
          <Lista titulo="Vehículo y repartidor" nombre="equipo" valor={asignacionId} opciones={equipos.map(a => [a.id, `${equipoDe(a.id).vehiculo.placa} · ${equipoDe(a.id).repartidor.nombre}`])} onChange={e => setAsignacionId(Number(e.target.value))} />
          <Texto titulo="Fecha" nombre="fecha" type="date" valor={hoy()} min={hoy()} required />
          <fieldset className={s.opciones}>
            <legend>Pedidos listos</legend>
            {listos.map(p => (
              <label key={p.id}>
                <input type="checkbox" checked={elegidos.includes(p.id)} onChange={() => setElegidos(elegidos.includes(p.id) ? elegidos.filter(id => id !== p.id) : [...elegidos, p.id])} />
                <span>#{p.id} · {clienteDe(p).nombre}<small>{p.zona} · {numero(pesoPedido(estado, p))} kg · para el {fecha(p.fechaEntrega)}</small></span>
              </label>
            ))}
          </fieldset>
          <div className={s.capacidad} data-excedida={peso > capacidad || undefined}>
            <span>Carga: <b>{numero(peso)} de {numero(capacidad)} kg</b>{peso > capacidad && " · Supera la capacidad"}</span>
            <progress value={Math.min(peso, capacidad)} max={capacidad} aria-label="Carga del vehículo" />
          </div>
        </Formulario>
      )}
    </Dialogo>
  );
}

type Accion = { tipo: "despachar" | "cancelar" | "cerrar" } | { tipo: "entregar" | "fallar"; entrega: Entrega } | null;

function DetalleRecorrido({ recorridoId, cerrar }: { recorridoId: number; cerrar: () => void }) {
  const { estado, ejecutar, avisar, puede, equipoDe, pedidoDe, clienteDe, ventaDe } = useReparto();
  const [accion, setAccion] = useState<Accion>(null);
  const [error, setError] = useState("");
  const recorrido = estado.recorridos.find(r => r.id === recorridoId)!;
  const { vehiculo, repartidor } = equipoDe(recorrido.asignacionId);
  const pedidos = recorrido.pedidos.map(pedidoDe);
  const entregaDe = (pedidoId: number) => estado.entregas.find(e => e.recorridoId === recorrido.id && e.pedidoId === pedidoId);
  const terminado = pedidos.every(p => ["entregada", "fallida"].includes(entregaDe(p.id)?.estado ?? ""));
  const planifica = puede("reparto.planificar");
  const volver = () => setAccion(null);

  async function intentar(tarea: () => Promise<unknown>) {
    setError("");
    try { await tarea(); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo completar la acción."); }
  }
  function mover(indice: number, paso: number) {
    const orden = [...recorrido.pedidos];
    [orden[indice], orden[indice + paso]] = [orden[indice + paso], orden[indice]];
    return intentar(() => ejecutar("recorridos.ordenar", { recorridoId, pedidos: orden }));
  }

  if (accion?.tipo === "despachar") {
    return <Confirmar titulo="Confirmar carga y salida" boton="Confirmar salida" cerrar={volver}
      detalle={<>Comprueba que estos lotes estén en el vehículo. Pasarán del depósito a {vehiculo.placa} y seguirán reservados.<ul>{pedidos.map(p => <li key={p.id}>Pedido #{p.id}: {ventaDe(p).reservas.map(r => `${r.cantidad} del lote ${estado.lotes.find(l => l.id === r.loteId)?.codigo}`).join(", ")}</li>)}</ul></>}
      aceptar={async () => { await ejecutar("recorridos.despachar", { recorridoId }); avisar("El recorrido salió."); }} />;
  }
  if (accion?.tipo === "cancelar") {
    return <Confirmar titulo="Cancelar recorrido" boton="Cancelar recorrido" peligro motivo="Motivo" cerrar={volver}
      detalle="Los pedidos volverán a la lista para reparto y conservarán sus productos reservados."
      aceptar={async motivo => { await ejecutar("recorridos.cancelar", { recorridoId, motivo }); avisar("Recorrido cancelado."); }} />;
  }
  if (accion?.tipo === "fallar") {
    return <Confirmar titulo="No se pudo entregar" boton="Registrar entrega fallida" peligro motivo="¿Qué pasó?" cerrar={volver}
      detalle="El pedido quedará sin entregar, el cliente verá el cambio y se creará una alerta."
      aceptar={async motivo => { await ejecutar("entregas.fallar", { entregaId: accion.entrega.id, motivo }); avisar("Entrega fallida registrada."); }} />;
  }
  if (accion?.tipo === "entregar") return <ConfirmarEntrega entrega={accion.entrega} cerrar={volver} />;
  if (accion?.tipo === "cerrar") return <CerrarRecorrido recorrido={recorrido} cerrar={volver} />;

  return (
    <Dialogo titulo={`Recorrido #${recorrido.id}`} cerrar={cerrar}>
      <Insignia estado={recorrido.estado} />
      <Detalles datos={[
        ["Repartidor", repartidor.nombre], ["Vehículo", vehiculo.placa], ["Fecha", fecha(recorrido.fecha)],
        ["Distancia en línea recta", `${numero(recorrido.distanciaKm)} km`],
        ["Carga", `${numero(redondear(sumar(pedidos, p => pesoPedido(estado, p))))} de ${numero(vehiculo.capacidad)} kg`],
        ["Justificación", recorrido.justificacion],
      ]} />
      <Mapa key={recorrido.pedidos.join()} descripcion="Orden de las paradas" ruta puntos={pedidos.flatMap(p => (p.destino ? [p.destino] : []))} />
      {error && <p className={base.error} role="alert">{error}</p>}
      {recorrido.estado === "en_ruta" && <p className={base.notice}>Normalmente, estos avances los registrará el repartidor en la app móvil. Aquí puedes probar el proceso.</p>}
      <Seccion titulo="Paradas">
        <ol className={s.paradas}>
          {pedidos.map((pedido, i) => {
            const entrega = entregaDe(pedido.id);
            const saldo = saldoDe(estado, ventaDe(pedido));
            return (
              <li key={pedido.id}>
                <div>
                  <strong>Pedido #{pedido.id} · {clienteDe(pedido).nombre}</strong>
                  <small>{pedido.destino?.direccion}. {pedido.destino?.referencias}</small>
                  <small>{pedido.destino?.contacto} · {pedido.destino?.telefono}</small>
                  <small>{ventaDe(pedido).lineas.map(l => `${l.cantidad} × ${l.nombre}`).join(", ")}</small>
                  {saldo > 0 && <b>Saldo: {moneda(saldo)}</b>}
                </div>
                <div className={base.actions}>
                  {entrega && <Insignia estado={entrega.estado} />}
                  {recorrido.estado === "planificado" && planifica && (
                    <>
                      <Boton aria-label={`Subir pedido ${pedido.id}`} disabled={!i} onClick={() => mover(i, -1)}>↑</Boton>
                      <Boton aria-label={`Bajar pedido ${pedido.id}`} disabled={i === pedidos.length - 1} onClick={() => mover(i, 1)}>↓</Boton>
                    </>
                  )}
                  {entrega && puede("reparto.entregar") && (
                    <>
                      {entrega.estado === "asignada" && <Boton tipo="principal" onClick={() => intentar(() => ejecutar("entregas.avanzar", { entregaId: entrega.id }))}>Ir en camino</Boton>}
                      {entrega.estado === "en_camino" && <Boton tipo="principal" onClick={() => intentar(() => ejecutar("entregas.avanzar", { entregaId: entrega.id }))}>Llegué</Boton>}
                      {entrega.estado === "en_atencion" && <Boton tipo="principal" onClick={() => setAccion({ tipo: "entregar", entrega })}>Entregar</Boton>}
                      {(entrega.estado === "en_camino" || entrega.estado === "en_atencion") && <Boton tipo="peligro" onClick={() => setAccion({ tipo: "fallar", entrega })}>No se pudo</Boton>}
                    </>
                  )}
                </div>
                {entrega && <details><summary>Historial de la entrega</summary><Historial cambios={entrega.historial} /></details>}
              </li>
            );
          })}
        </ol>
      </Seccion>
      {planifica && recorrido.estado === "planificado" && (
        <footer>
          <Boton tipo="peligro" onClick={() => setAccion({ tipo: "cancelar" })}>Cancelar recorrido</Boton>
          <Boton tipo="principal" onClick={() => setAccion({ tipo: "despachar" })}>Confirmar carga y salida</Boton>
        </footer>
      )}
      {planifica && recorrido.estado === "en_ruta" && (
        <footer><Boton tipo="principal" disabled={!terminado} title={terminado ? undefined : "Termina todas las entregas primero"} onClick={() => setAccion({ tipo: "cerrar" })}>Cerrar recorrido</Boton></footer>
      )}
    </Dialogo>
  );
}

function ConfirmarEntrega({ entrega, cerrar }: { entrega: Entrega; cerrar: () => void }) {
  const { estado, ejecutar, avisar, puede, pedidoDe, ventaDe } = useReparto();
  const [comprobante, setComprobante] = useState("");
  const pedido = pedidoDe(entrega.pedidoId);
  const venta = ventaDe(pedido);
  const revision = enRevision(estado, venta.id);
  const porCobrar = redondear(saldoDe(estado, venta) - revision);
  const prestamos = estado.prestamos.filter(p => p.clienteId === pedido.clienteId && pendientePrestamo(p) > 0);
  const puedeCobrar = puede("pagos.registrar") && porCobrar > 0;
  return (
    <Dialogo titulo={`Entregar pedido #${pedido.id}`} cerrar={cerrar}>
      <Formulario boton="Confirmar entrega" cancelar={cerrar} guardar={async v => {
        const importe = puedeCobrar ? v.numero("importe") : 0;
        const devueltos = v.numero("devueltos");
        await ejecutar("entregas.confirmar", {
          entregaId: entrega.id,
          cobro: importe > 0 ? leerCobro(v, comprobante) : null,
          devolucion: devueltos > 0 ? { prestamoId: v.numero("prestamo"), cantidad: devueltos, condicion: v.texto("condicion") } : null,
          incidencia: v.texto("incidencia"),
        });
        cerrar();
        avisar("Entrega confirmada y venta completada.");
      }}>
        <div className={s.consecuencia}>
          <b>Comprueba los productos:</b> {venta.lineas.map(l => `${l.cantidad} × ${l.nombre}`).join(", ")}.
          <br />La venta debe estar pagada o cubierta por un crédito vigente.
        </div>
        {revision > 0 && <p className={base.notice}>Hay {moneda(revision)} en revisión. Una persona autorizada debe confirmar el QR antes de entregar.</p>}
        {puedeCobrar && <CamposCobro importe={venta.condicion === "credito" ? 0 : porCobrar} comprobante={comprobante} cambiarComprobante={setComprobante} medios={opcionesMedio.filter(([medio]) => medio !== "qr")} />}
        {prestamos.length > 0 && (
          <>
            <Lista titulo="Envase devuelto" nombre="prestamo" opciones={prestamos.map(p => [p.id, `${estado.tiposActivo.find(t => t.id === p.tipoActivoId)?.nombre} (${pendientePrestamo(p)} pendientes)`])} />
            <Numero titulo="Cantidad devuelta" nombre="devueltos" valor={0} ayuda="Deja 0 si no devolvió envases." />
            <Lista titulo="Estado del envase" nombre="condicion" opciones={condiciones} />
          </>
        )}
        <Area titulo="Incidencias (opcional)" nombre="incidencia" />
      </Formulario>
    </Dialogo>
  );
}

function CerrarRecorrido({ recorrido, cerrar }: { recorrido: Recorrido; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useReparto();
  const sinEntregar = recorrido.carga.filter(c => !c.entregada);
  const campo = (i: number, tipo: string) => `${tipo}${i}`;
  return (
    <Dialogo titulo={`Cerrar recorrido #${recorrido.id}`} cerrar={cerrar}>
      <Formulario boton="Cerrar recorrido" cancelar={cerrar} guardar={async v => {
        await ejecutar("recorridos.cerrar", {
          recorridoId: recorrido.id, justificacion: v.texto("justificacion"),
          lineas: sinEntregar.map((c, i) => ({
            pedidoId: c.pedidoId, loteId: c.loteId, origen: c.ubicacion,
            retornada: v.numero(campo(i, "retornada")), perdida: v.numero(campo(i, "perdida")),
          })),
        });
        cerrar();
        avisar("Recorrido cerrado y carga comprobada.");
      }}>
        <p className={s.consecuencia}>
          Se cargaron {sumar(recorrido.carga, c => c.cantidad)} unidades y se entregaron {sumar(recorrido.carga, c => c.entregada)}.
          {sinEntregar.length > 0 ? " Cuenta lo que volvió. Lo devuelto y lo perdido deben sumar lo que no se entregó." : " No falta nada por devolver."}
        </p>
        {sinEntregar.map((c, i) => {
          const nombre = estado.productos.find(p => p.id === c.productoId)?.nombre;
          return (
            <fieldset key={i} className={s.grupo}>
              <legend>Pedido #{c.pedidoId} · {nombre} · {c.cantidad} unidades</legend>
              <Numero titulo="Volvieron" nombre={campo(i, "retornada")} valor={c.cantidad} max={c.cantidad} />
              <Numero titulo="Perdidas o faltantes" nombre={campo(i, "perdida")} valor={0} max={c.cantidad} />
            </fieldset>
          );
        })}
        {sinEntregar.length > 0 && <Area titulo="Explicación de las pérdidas (si hubo)" nombre="justificacion" />}
      </Formulario>
    </Dialogo>
  );
}

function Resolver({ entrega, cerrar }: { entrega: Entrega; cerrar: () => void }) {
  const { ejecutar, avisar } = useReparto();
  const [decision, setDecision] = useState<"reprogramar" | "pendiente" | "cancelar">("reprogramar");
  return (
    <Dialogo titulo={`Resolver pedido #${entrega.pedidoId}`} cerrar={cerrar}>
      <Formulario boton="Guardar decisión" peligro={decision === "cancelar"} cancelar={cerrar} guardar={async v => {
        await ejecutar("entregas.resolver", { entregaId: entrega.id, decision, fecha: v.texto("fecha"), motivo: v.texto("motivo") });
        cerrar();
        avisar("Entrega resuelta. El intento anterior se conserva.");
      }}>
        <p className={s.consecuencia}>
          {decision === "cancelar"
            ? "Se cancelará el pedido y se liberarán los productos. Los pagos confirmados quedarán pendientes de reembolso."
            : "Se volverán a reservar todos los productos. Si alguno se perdió, se buscará otra unidad disponible."}
        </p>
        <Lista titulo="¿Qué hacemos?" nombre="decision" valor={decision} opciones={[["reprogramar", "Reprogramar la entrega"], ["pendiente", "Volver a pedidos por repartir"], ["cancelar", "Cancelar el pedido"]]} onChange={e => setDecision(e.target.value as typeof decision)} />
        {decision === "reprogramar" && <Texto titulo="Nueva fecha" nombre="fecha" type="date" min={hoy()} required />}
        <Area titulo="Motivo" nombre="motivo" required />
      </Formulario>
    </Dialogo>
  );
}
