import Image from "next/image";
import Link from "next/link";
import Marco from "../tienda/marco";
import Catalogo from "./catalogo";
import styles from "../tienda/tienda.module.css";
export default async function PaginaCatalogo({ searchParams }: { searchParams: Promise<{ categoria?: string; producto?: string }> }) {
  const { categoria,producto } = await searchParams;
  return <Marco><main className={styles.pagina}><div className={styles.migas}><Link href="/">Inicio</Link><span>/</span><span>Catálogo</span></div><header className={styles.portadaCatalogo}><div><p>NUESTRO CATÁLOGO</p><h1>Frescura que llega<br /><em>a tu mesa.</em></h1><span>Agua de mesa, saborizadas, hielo, pulpas de fruta y equipos. Elige, agrega al carrito y recíbelo en tu puerta.</span><a href="/catalogo-oficial/catalogo-bajo-cero.pdf" target="_blank" rel="noreferrer">Ver el catálogo en PDF ↗</a></div><div className={styles.portadaFotos} aria-hidden="true">{["botellon-20l","saborizada","hielo-15","pulpa-maracuya"].map((foto,i)=><span key={foto} data-n={i}><Image src={`/catalogo-oficial/${foto}.webp`} alt="" fill sizes="(max-width:700px) 40vw, 220px" quality={90} priority={i===0} /></span>)}</div></header><Catalogo key={`${categoria || "todos"}-${producto || ""}`} categoriaInicial={categoria || "Todos"} productoInicial={producto || ""} /></main></Marco>;
}
