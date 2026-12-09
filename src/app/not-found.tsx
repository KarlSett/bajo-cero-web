import Image from "next/image";
import Link from "next/link";
import Marco from "./tienda/marco";
import Icono from "./tienda/icono";
import s from "./tienda/paginas.module.css";

export const metadata = { title: "Página no encontrada", robots: { index: false, follow: false } };

export default function NoEncontrada() {
  return (
    <Marco>
      <main className={s.pagina}>
        <section className={s.portada}>
          <div>
            <p className={s.etiqueta}>Error 404</p>
            <h1>Esta página se<br /><em>nos derritió.</em></h1>
            <p>El enlace no existe o cambió de lugar. Pero el agua sigue fresca: vuelve al catálogo o al inicio.</p>
            <div className={s.botones}>
              <Link href="/catalogo" className={s.botonClaro}>Ver el catálogo <Icono nombre="flecha" /></Link>
              <Link href="/" className={s.botonBorde}>Ir al inicio</Link>
            </div>
          </div>
          <div className={s.fotos} aria-hidden="true">
            <span><Image src="/catalogo-oficial/hielo-15.webp" alt="" fill sizes="300px" /></span>
            <span><Image src="/catalogo-oficial/botella-600-normal.webp" alt="" fill sizes="200px" /></span>
          </div>
        </section>
      </main>
    </Marco>
  );
}
