import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { SITIO, serializarJsonLd, urlSitio } from "@/lib/sitio";
import Marco from "../tienda/marco";
import { productos } from "../tienda/datos";
import Catalogo from "./catalogo";
import styles from "../tienda/tienda.module.css";

export const metadata: Metadata = {
  title: "Catálogo de productos",
  description:
    "Explora botellones retornables de 10 y 20 litros, botellas de agua de mesa, aguas saborizadas, hielo en cubitos, pulpas de fruta y dispensadores Bajo Cero.",
  alternates: { canonical: "/catalogo" },
  openGraph: {
    type: "website",
    locale: SITIO.idioma,
    siteName: SITIO.nombre,
    title: `Catálogo de productos | ${SITIO.nombre}`,
    description:
      "Precios y presentaciones oficiales de agua de mesa, saborizadas, hielo, pulpas de fruta y equipos Bajo Cero.",
    url: "/catalogo",
  },
};

export default function PaginaCatalogo() {
  const base = urlSitio();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: base },
        { "@type": "ListItem", position: 2, name: "Catálogo", item: `${base}/catalogo` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Catálogo oficial de Bajo Cero",
      numberOfItems: productos.length,
      itemListElement: productos.map((p, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${base}/catalogo/${p.id}`,
        name: p.nombre,
      })),
    },
  ];

  return (
    <Marco>
      <main className={styles.pagina}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializarJsonLd(jsonLd) }} />
        <div className={styles.migas}>
          <Link href="/">Inicio</Link>
          <span>/</span>
          <span>Catálogo</span>
        </div>
        <header className={styles.portadaCatalogo}>
          <div>
            <p>NUESTRO CATÁLOGO</p>
            <h1>
              Frescura que llega
              <br />
              <em>a tu mesa.</em>
            </h1>
            <span>
              Agua de mesa, saborizadas, hielo, pulpas de fruta y equipos. Elige, agrega al carrito y recíbelo en tu
              puerta.
            </span>
            <a href="/catalogo-oficial/catalogo-bajo-cero.pdf" target="_blank" rel="noreferrer">
              Ver el catálogo en PDF ↗
            </a>
          </div>
          <div className={styles.portadaFotos} aria-hidden="true">
            {["botellon-20l", "saborizada", "hielo-15", "pulpa-maracuya"].map((foto, i) => (
              <span key={foto} data-n={i}>
                <Image
                  src={`/catalogo-oficial/${foto}.webp`}
                  alt=""
                  fill
                  sizes="(max-width:700px) 40vw, 220px"
                  quality={90}
                  priority={i === 0}
                />
              </span>
            ))}
          </div>
        </header>
        <Suspense fallback={<p className={styles.nota} role="status">Cargando catálogo…</p>}>
          <Catalogo />
        </Suspense>
      </main>
    </Marco>
  );
}
