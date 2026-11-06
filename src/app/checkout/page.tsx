import { redirect } from "next/navigation";
import { leerSesion } from "@/lib/sesion";
import Marco from "../tienda/marco";
import Contenido from "../carrito/contenido";
import styles from "../tienda/tienda.module.css";
export default async function Checkout() {
  const sesion = await leerSesion();
  if (!sesion || sesion.tipo !== "cliente") redirect("/login?volver=/checkout");
  return <Marco><main className={styles.pagina}><header className={styles.cabeceraPagina}><p className={styles.etiqueta}>UN PASO MÁS CERCA</p><h1>Revisa tu selección.</h1><p>Hola, {sesion.nombre}. Tus productos están guardados en este dispositivo.</p></header><Contenido checkout cliente /></main></Marco>;
}
