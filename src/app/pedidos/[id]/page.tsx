import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { consultarApi, leerSesion } from "@/lib/sesion";
import Marco from "../../tienda/marco";
import { moneda } from "../../tienda/datos";
import styles from "../../tienda/tienda.module.css";
import AccionesPedido from "./acciones-pedido";

export const metadata: Metadata = { title: "Seguimiento de pedido", robots: { index: false, follow: false } };

type Evento = { estado?: string; estadoNuevo?: string; fecha?: string; fechaHora?: string; observacion?: string };
type Linea = { producto?: string; formato?: string; cantidad?: number; cantidadPaquetes?: number; precioUnitarioCobrado?: number; precioUnitario?: number; importe?: number };

export default async function DetallePedidoCliente({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pagar?: string }>;
}) {
  const sesion = await leerSesion();
  if (!sesion) redirect("/login");
  if (sesion.tipo !== "cliente") redirect("/panel");

  const { id } = await params;
  const { pagar } = await searchParams;
  if (!/^\d+$/.test(id)) notFound();
  const pedidoId = Number(id);

  let pedido: Record<string, unknown> | null = null;
  let seguimiento: Record<string, unknown> | null = null;
  let error = "";

  const [resPedido, resSeg] = await Promise.allSettled([
    consultarApi(`/api/pedidos/${pedidoId}`, sesion),
    consultarApi(`/api/pedidos/${pedidoId}/seguimiento`, sesion),
  ]);

  if (resPedido.status === "fulfilled") {
    pedido = resPedido.value as Record<string, unknown>;
  } else {
    error = resPedido.reason instanceof Error ? resPedido.reason.message : "No se pudo consultar el pedido.";
  }

  if (resSeg.status === "fulfilled") {
    seguimiento = resSeg.value as Record<string, unknown>;
  }

  const estado = String(seguimiento?.estado ?? pedido?.estado ?? "pendiente");
  const modalidad = String(seguimiento?.modalidad ?? pedido?.modalidad ?? "");
  const direccionEntrega = String(seguimiento?.destinoDireccion ?? pedido?.direccion ?? "").trim();
  const destinoLat = typeof seguimiento?.destinoLatitud === "number" ? seguimiento.destinoLatitud : null;
  const destinoLng = typeof seguimiento?.destinoLongitud === "number" ? seguimiento.destinoLongitud : null;
  const repartidor =
    seguimiento?.repartidor && typeof seguimiento.repartidor === "object"
      ? (seguimiento.repartidor as { nombre?: string; placa?: string; estadoRecorrido?: string })
      : null;
  const costoEnvio = typeof pedido?.costoEnvio === "number" ? pedido.costoEnvio : null;
  const total = typeof pedido?.total === "number" ? pedido.total : null;
  const saldo =
    typeof seguimiento?.saldoPendiente === "number"
      ? seguimiento.saldoPendiente
      : typeof pedido?.saldo === "number"
        ? pedido.saldo
        : total ?? 0;
  const ventaId =
    typeof pedido?.ventaId === "number"
      ? pedido.ventaId
      : typeof seguimiento?.ventaId === "number"
        ? seguimiento.ventaId
        : null;
  const lineas: Linea[] = Array.isArray(pedido?.lineas) ? (pedido.lineas as Linea[]) : [];
  const eventos: Evento[] = Array.isArray(seguimiento?.historial)
    ? (seguimiento.historial as Evento[])
    : Array.isArray(seguimiento?.eventos)
      ? (seguimiento.eventos as Evento[])
      : Array.isArray(seguimiento)
        ? (seguimiento as Evento[])
        : [];

  return (
    <Marco>
      <main className={styles.pagina}>
        <nav className={styles.migas} aria-label="Ruta de navegación">
          <Link href="/">Inicio</Link>
          <span>/</span>
          <Link href="/pedidos">Mis pedidos</Link>
          <span>/</span>
          <span>Pedido #{pedidoId}</span>
        </nav>

        <header className={styles.cabeceraPagina}>
          <p className={styles.etiqueta}>SEGUIMIENTO EN LÍNEA</p>
          <h1>Pedido #{pedidoId}.</h1>
          <p>Estado actual: {estado}.</p>
        </header>

        {error && !pedido ? (
          <div role="alert" className={`${styles.mensaje} ${styles.error}`}>
            {error} <Link href="/pedidos">Volver a mis pedidos</Link>
          </div>
        ) : (
          <div className={styles.carritoGrid}>
            <section className={styles.resumen}>
              <h2>Detalle del pedido</h2>
              <dl className={styles.datosCuenta}>
                <div>
                  <dt>Estado</dt>
                  <dd>{estado}</dd>
                </div>
                {Boolean(modalidad) && (
                  <div>
                    <dt>Modalidad</dt>
                    <dd>{modalidad === "domicilio" ? "Entrega a domicilio" : modalidad === "retiro" ? "Retiro en local" : modalidad}</dd>
                  </div>
                )}
                {Boolean(direccionEntrega) && (
                  <div>
                    <dt>Dirección de entrega</dt>
                    <dd>
                      {direccionEntrega}
                      {destinoLat !== null && destinoLng !== null && (
                        <>
                          {" · "}
                          <a
                            href={`https://www.google.com/maps?q=${destinoLat},${destinoLng}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Ver en mapa ↗
                          </a>
                        </>
                      )}
                    </dd>
                  </div>
                )}
                {repartidor?.nombre && (
                  <div>
                    <dt>Repartidor asignado</dt>
                    <dd>
                      {repartidor.nombre}
                      {repartidor.placa ? ` · Vehículo ${repartidor.placa}` : ""}
                    </dd>
                  </div>
                )}
                {Boolean(pedido?.metodoPago) && (
                  <div>
                    <dt>Método de pago</dt>
                    <dd>{String(pedido?.metodoPago)}</dd>
                  </div>
                )}
                {Boolean(pedido?.fechaPedido) && (
                  <div>
                    <dt>Fecha</dt>
                    <dd>{new Date(String(pedido?.fechaPedido)).toLocaleString("es-BO")}</dd>
                  </div>
                )}
                {costoEnvio !== null && (
                  <div>
                    <dt>Envío</dt>
                    <dd>{costoEnvio === 0 ? "Sin costo" : moneda(costoEnvio)}</dd>
                  </div>
                )}
                {total !== null && (
                  <div>
                    <dt>Total</dt>
                    <dd>{moneda(total)}</dd>
                  </div>
                )}
              </dl>

              {lineas.length > 0 && (
                <div className={styles.tabla} style={{ marginTop: 20 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th>Cantidad</th>
                        <th>Importe</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineas.map((l, i) => (
                        <tr key={i}>
                          <td>
                            {l.producto ?? "Producto"} {l.formato ? `(${l.formato})` : ""}
                          </td>
                          <td>{l.cantidadPaquetes ?? l.cantidad ?? 1}</td>
                          <td>{typeof l.importe === "number" ? moneda(l.importe) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <AccionesPedido
                pedidoId={pedidoId}
                ventaId={ventaId}
                estado={estado}
                saldo={saldo}
                abrirQrInicial={pagar === "qr"}
              />
            </section>

            <aside className={styles.resumen}>
              <h2>Historial de seguimiento</h2>
              {eventos.length > 0 ? (
                <dl className={styles.datosCuenta}>
                  {eventos.map((ev, idx) => (
                    <div key={idx}>
                      <dt>{ev.estadoNuevo ?? ev.estado ?? "Actualización"}</dt>
                      <dd>
                        {ev.fechaHora || ev.fecha
                          ? new Date(String(ev.fechaHora ?? ev.fecha)).toLocaleString("es-BO")
                          : "Registrado"}
                        {ev.observacion ? ` · ${ev.observacion}` : ""}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p>Cuando tu pedido cambie de estado, verás cada actualización aquí.</p>
              )}
              <Link href="/pedidos" className={styles.volver}>
                ← Volver a mis pedidos
              </Link>
            </aside>
          </div>
        )}
      </main>
    </Marco>
  );
}
