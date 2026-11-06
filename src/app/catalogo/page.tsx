import Link from "next/link";
import Marco from "../tienda/marco";
import Catalogo from "./catalogo";
import styles from "../tienda/tienda.module.css";
export default async function PaginaCatalogo({ searchParams }: { searchParams: Promise<{ categoria?: string; producto?: string }> }) {
  const { categoria,producto } = await searchParams;
  return <Marco><main className={styles.pagina}><div className={styles.migas}><Link href="/">Inicio</Link><span>/</span><span>Productos</span></div><header className={styles.cabeceraPagina}><p className={styles.etiqueta}>NUESTROS PRODUCTOS</p><h1>El catálogo de Bajo Cero.</h1><p>Agua de mesa, saborizadas, hielo, pulpas y equipos. Las fotos, presentaciones y precios de nuestro catálogo oficial, en un solo lugar.</p></header><Catalogo key={`${categoria || "todos"}-${producto || ""}`} categoriaInicial={categoria || "Todos"} productoInicial={producto || ""} /></main></Marco>;
}
