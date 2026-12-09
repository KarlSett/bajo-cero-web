import Link from "next/link";
import { SITIO, serializarJsonLd, urlSitio } from "@/lib/sitio";
import MarcoTienda from "./tienda/marco";
import Icono from "./tienda/icono";
import styles from "./tienda/tienda.module.css";
import Hero from "./tienda/hero";
import Movimiento from "./tienda/movimiento";
import Explorador from "./tienda/explorador";
import Destacados from "./tienda/destacados";
import Pulpas from "./tienda/pulpas";
import ComoPedir from "./tienda/como-pedir";

export default function Home() {
  const base = urlSitio();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      name: SITIO.nombre,
      description: SITIO.descripcion,
      url: base,
      logo: `${base}/marca/logo-original.png`,
      image: `${base}/opengraph-image.png`,
      priceRange: "Bs",
      address: {
        "@type": "PostalAddress",
        addressLocality: SITIO.ciudad,
        addressRegion: SITIO.region,
        addressCountry: SITIO.pais,
      },
      areaServed: {
        "@type": "AdministrativeArea",
        name: `${SITIO.region}, Bolivia`,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITIO.nombre,
      url: base,
      inLanguage: "es-BO",
      potentialAction: {
        "@type": "SearchAction",
        target: `${base}/catalogo?categoria={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ];
  return <MarcoTienda><Movimiento><main className={styles.inicio}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializarJsonLd(jsonLd) }} />
    <Hero />
    <div className={styles.franga}><span>Agua de mesa</span><b>✳</b><span>Saborizadas</span><b>✳</b><span>Hielo en cubitos</span><b>✳</b><span>Pulpas de fruta</span><b>✳</b><span>Hecho en Chuquisaca</span></div>
    <Explorador />
    <section className={styles.destacados} data-revelar><div className={styles.seccionCabecera}><div><p className={styles.etiqueta}>DEL CATÁLOGO A TU CARRITO</p><h2>Los de todos los días.</h2></div><Link className={styles.enlaceFlecha} href="/catalogo">Ver catálogo completo <Icono nombre="flecha" /></Link></div><Destacados /><p className={styles.fuentePrecio}>Precios del catálogo oficial de Bajo Cero.</p></section>
    <Pulpas />
    <ComoPedir />
    <section className={styles.sobreNosotros} data-revelar><div><p className={styles.etiqueta}>DE NUESTRA TIERRA</p><h2>Somos Bajo Cero.<br />Somos de Chuquisaca.</h2></div><div><p>Producimos agua purificada y derivados. Nuestras presentaciones acompañan a hogares y negocios: desde una botella para llevar hasta el botellón que reúne a toda la familia.</p><p>Cuidamos cada paso, desde la purificación hasta la entrega en tu puerta. Y tus botellones vacíos vuelven a la planta para llenarse otra vez.</p><a className={styles.enlaceFlecha} href="/catalogo-oficial/catalogo-bajo-cero.pdf" target="_blank" rel="noreferrer">Ver catálogo de la empresa <Icono nombre="flecha" /></a></div></section>
    <section className={styles.cierre} data-revelar><div><p className={styles.etiqueta}>PARA TU TIENDA, OFICINA O NEGOCIO</p><h2>¿Necesitas más de un pack?</h2><p>Conoce las presentaciones y crea tu cuenta de empresa.</p></div><Link className={styles.botonPrincipal} href="/mayorista">Compras para empresas <Icono nombre="flecha" /></Link></section>
  </main></Movimiento></MarcoTienda>;
}
