import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { leerSesion, consultarApi } from "@/lib/sesion";
import Marco from "../tienda/marco";
import { moneda } from "../tienda/datos";
import styles from "../tienda/tienda.module.css";

export const metadata: Metadata = { title: "Historial de compras", robots: { index: false, follow: false } };
export default async function Compras() {
  const sesion = await leerSesion();
  if (!sesion) redirect("/login");
  if (sesion.tipo !== "cliente") redirect("/panel");
  let filas: Record<string, unknown>[] = []; let error = "";
  try { const datos = await consultarApi("/api/clientes/yo/historial/compras", sesion); filas = Array.isArray(datos) ? datos : datos.items || datos.compras || []; } catch (e) { error = e instanceof Error ? e.message : "No se pudo consultar el historial."; }
  return <Marco><main className={styles.pagina}><header className={styles.cabeceraPagina}><p className={styles.etiqueta}>TU HISTORIAL</p><h1>Tus compras, aquí.</h1><p>Consulta las compras registradas para tu cuenta de Bajo Cero.</p></header>{error ? <div role="alert" className={`${styles.mensaje} ${styles.error}`}>{error} <Link href="/compras">Volver a intentar</Link></div> : filas.length ? <div className={styles.tabla}><table><thead><tr><th>Compra</th><th>Fecha</th><th>Estado</th><th>Pago</th><th>Total</th></tr></thead><tbody>{filas.map((p, i) => <tr key={String(p.ventaId || i)}><td>#{String(p.ventaId || p.id || "—")}</td><td>{p.fecha ? new Date(String(p.fecha)).toLocaleDateString("es-BO") : "—"}</td><td>{String(p.estado || "—")}</td><td>{String(p.estadoPago || "—")}</td><td>{typeof p.total === "number" ? moneda(p.total) : "—"}</td></tr>)}</tbody></table></div> : <div className={styles.sinResultados}><h2>Aún no tienes compras registradas.</h2><p>Cuando registres una compra, podrás consultarla aquí.</p><Link href="/catalogo" className={styles.botonPrincipal}>Explorar catálogo</Link></div>}</main></Marco>;
}
