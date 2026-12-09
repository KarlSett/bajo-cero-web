import type { Metadata } from "next";
import Marco from "../tienda/marco";
import Contenido from "./contenido";
import styles from "../tienda/tienda.module.css";

export const metadata: Metadata = { title: "Mi carrito", robots: { index: false, follow: false } };

export default function PaginaCarrito() { return <Marco><main className={styles.pagina}><header className={styles.cabeceraPagina}><p className={styles.etiqueta}>TU SELECCIÓN</p><h1>Mi carrito.</h1><p>Revisa las presentaciones y cantidades que elegiste.</p></header><Contenido /></main></Marco>; }
