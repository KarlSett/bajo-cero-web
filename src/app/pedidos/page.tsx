import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { leerSesion, consultarApi } from "@/lib/sesion";
import Marco from "../tienda/marco";
import { moneda } from "../tienda/datos";
import styles from "../tienda/tienda.module.css";

export const metadata: Metadata = { title: "Mis pedidos", robots: { index: false, follow: false } };

export default async function Pedidos() {
  const sesion = await leerSesion();
  if (!sesion) redirect("/login");
  if (sesion.tipo === "empleado") redirect("/panel");
  let filas: Record<string, unknown>[] = [];
  let error = "";
  try {
    const datos = await consultarApi("/api/clientes/yo/historial/pedidos", sesion);
    filas = Array.isArray(datos) ? datos : datos.items || datos.pedidos || [];
  } catch (e) {
    error = e instanceof Error ? e.message : "No se pudo consultar el historial.";
  }
  return (
    <Marco>
      <main className={styles.pagina}>
        <header className={styles.cabeceraPagina}>
          <p className={styles.etiqueta}>TU HISTORIAL</p>
          <h1>Mis pedidos.</h1>
          <p>Consulta los pedidos asociados a tu cuenta de Bajo Cero.</p>
        </header>
        {error ? (
          <p role="alert" className={`${styles.mensaje} ${styles.error}`}>
            {error}
          </p>
        ) : filas.length ? (
          <div className={styles.tabla}>
            <table>
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Fecha</th>
                  <th>Entrega</th>
                  <th>Estado</th>
                  <th>Total</th>
                  <th>Seguimiento</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((p, i) => {
                  const id = p.pedidoClienteId || p.id;
                  const dir = String(p.destinoDireccion || p.direccion || "").trim();
                  const mod = String(p.modalidad || "");
                  return (
                    <tr key={String(id || i)}>
                      <td>#{String(id || "—")}</td>
                      <td>{p.fechaPedido ? new Date(String(p.fechaPedido)).toLocaleDateString("es-BO") : "—"}</td>
                      <td>{dir || (mod === "retiro" ? "Retiro en local" : "—")}</td>
                      <td>{String(p.estado || "—")}</td>
                      <td>{typeof p.total === "number" ? moneda(p.total) : "Por confirmar"}</td>
                      <td>{id ? <Link href={`/pedidos/${String(id)}`}>Ver seguimiento →</Link> : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.sinResultados}>
            <h2>Aún no hay pedidos para mostrar.</h2>
            <p>Los pedidos registrados para tu cuenta aparecerán aquí.</p>
            <Link className={styles.botonPrincipal} href="/catalogo">
              Explorar catálogo
            </Link>
          </div>
        )}
      </main>
    </Marco>
  );
}
