import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SITIO, serializarJsonLd, urlSitio } from "@/lib/sitio";
import Marco from "../../tienda/marco";
import { moneda, productos } from "../../tienda/datos";
import styles from "../../tienda/tienda.module.css";
import AgregarProducto from "./agregar-producto";
import pStyles from "./producto.module.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return productos.map((p) => ({ slug: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const producto = productos.find((p) => p.id === slug);
  if (!producto) return { title: "Producto no encontrado", robots: { index: false, follow: false } };

  const titulo = `${producto.nombre} (${producto.presentacion})`;
  const descripcion = `${producto.descripcion} Precio de referencia ${moneda(producto.precio)}. Pide en línea en ${SITIO.nombre}, ${SITIO.ciudad}, ${SITIO.region}.`;

  return {
    title: titulo,
    description: descripcion,
    alternates: { canonical: `/catalogo/${producto.id}` },
    openGraph: {
      type: "website",
      locale: SITIO.idioma,
      siteName: SITIO.nombre,
      title: `${titulo} | ${SITIO.nombre}`,
      description: descripcion,
      images: [{ url: producto.imagen, alt: `${producto.nombre} — ${SITIO.nombre}` }],
    },
  };
}

export default async function PaginaProducto({ params }: Props) {
  const { slug } = await params;
  const producto = productos.find((p) => p.id === slug);
  if (!producto) notFound();

  const base = urlSitio();
  const relacionados = productos
    .filter((p) => p.categoria === producto.categoria && p.id !== producto.id)
    .slice(0, 4);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: producto.nombre,
      description: producto.descripcion,
      image: [`${base}${producto.imagen}`],
      sku: producto.id,
      category: producto.categoria,
      brand: { "@type": "Brand", name: SITIO.nombre },
      offers: {
        "@type": "Offer",
        url: `${base}/catalogo/${producto.id}`,
        priceCurrency: SITIO.moneda,
        price: producto.precio,
        availability: "https://schema.org/InStock",
        seller: { "@type": "Organization", name: SITIO.nombre },
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: base },
        { "@type": "ListItem", position: 2, name: "Catálogo", item: `${base}/catalogo` },
        {
          "@type": "ListItem",
          position: 3,
          name: producto.categoria,
          item: `${base}/catalogo?categoria=${encodeURIComponent(producto.categoria)}`,
        },
        { "@type": "ListItem", position: 4, name: producto.nombre, item: `${base}/catalogo/${producto.id}` },
      ],
    },
  ];

  return (
    <Marco>
      <main className={styles.pagina}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializarJsonLd(jsonLd) }} />

        <nav className={styles.migas} aria-label="Ruta de navegación">
          <Link href="/">Inicio</Link>
          <span>/</span>
          <Link href="/catalogo">Catálogo</Link>
          <span>/</span>
          <Link href={`/catalogo?categoria=${encodeURIComponent(producto.categoria)}`}>{producto.categoria}</Link>
          <span>/</span>
          <span>{producto.nombre}</span>
        </nav>

        <article className={pStyles.ficha}>
          <div className={pStyles.fotoCaja} data-categoria={producto.categoria}>
            <Image
              src={producto.imagen}
              alt={`${producto.nombre} — ${producto.presentacion}`}
              fill
              priority
              quality={90}
              sizes="(max-width: 900px) 92vw, 480px"
            />
            {producto.etiqueta && <span className={pStyles.insignia}>{producto.etiqueta}</span>}
          </div>

          <div className={pStyles.info}>
            <p className={styles.etiqueta}>{producto.categoria}</p>
            <h1>{producto.nombre}</h1>
            <p className={pStyles.presentacion}>{producto.presentacion}</p>
            <p className={pStyles.precio}>
              {moneda(producto.precio)}
              <small>{producto.presentacion.startsWith("Pack") ? "/ pack" : "/ unidad"}</small>
            </p>
            <p className={pStyles.descripcion}>{producto.descripcion}</p>

            <AgregarProducto producto={producto} />

            <p className={styles.nota}>
              Entrega a domicilio en zonas de cobertura o retiro en planta sin costo de envío. El envío y las promociones
              vigentes se calculan al confirmar tu pedido.
            </p>

            <div className={pStyles.enlaces}>
              <Link className={styles.volver} href={`/catalogo?categoria=${encodeURIComponent(producto.categoria)}`}>
                ← Ver más en {producto.categoria}
              </Link>
              <a
                className={styles.volver}
                href={`/catalogo-oficial/catalogo-bajo-cero.pdf#page=${producto.pagina}`}
                target="_blank"
                rel="noreferrer"
              >
                Ver en el catálogo PDF (pág. {producto.pagina}) ↗
              </a>
            </div>
          </div>
        </article>

        {relacionados.length > 0 && (
          <section className={pStyles.relacionados} aria-labelledby="productos-relacionados">
            <h2 id="productos-relacionados">También en {producto.categoria}</h2>
            <div className={pStyles.grillaRel}>
              {relacionados.map((rel) => (
                <Link key={rel.id} href={`/catalogo/${rel.id}`} className={pStyles.tarjetaRel}>
                  <div className={pStyles.fotoRel}>
                    <Image
                      src={rel.imagen}
                      alt={`${rel.nombre} — ${rel.presentacion}`}
                      fill
                      sizes="(max-width: 900px) 45vw, 240px"
                    />
                  </div>
                  <div className={pStyles.textoRel}>
                    <small>{rel.presentacion}</small>
                    <strong>{rel.nombre}</strong>
                    <b>{moneda(rel.precio)}</b>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </Marco>
  );
}
