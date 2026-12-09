import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SITIO, serializarJsonLd } from "@/lib/sitio";
import Marco from "../tienda/marco";
import Icono from "../tienda/icono";
import s from "../tienda/paginas.module.css";

export const metadata: Metadata = {
  title: "Entregas a domicilio y retiro",
  description:
    "Conoce cómo funcionan las entregas a domicilio, el retiro en local, las formas de pago en efectivo o QR y el seguimiento de tu pedido en Bajo Cero.",
  alternates: { canonical: "/envios" },
  openGraph: {
    type: "website",
    locale: SITIO.idioma,
    siteName: SITIO.nombre,
    title: `Entregas a domicilio y retiro | ${SITIO.nombre}`,
    description: "Entrega en tu puerta en zonas de cobertura o retiro en planta sin costo de envío.",
    url: "/envios",
  },
};

const estados = [
  { icono: "carrito", titulo: "Pedido confirmado", texto: "Reservamos tus productos apenas confirmas el pedido." },
  { icono: "botella", titulo: "En preparación", texto: "Alistamos tu pedido en la planta." },
  { icono: "envio", titulo: "En camino", texto: "El repartidor sale con tu pedido. Lo ves en «Mis pedidos»." },
  { icono: "gota", titulo: "Entregado", texto: "Recibes tus productos y, si corresponde, devuelves tus botellones vacíos." },
];

const preguntas = [
  ["¿Cómo sé si llegan a mi dirección?", "Al hacer tu pedido marcas tu ubicación en el mapa. El sistema revisa si está dentro de una zona de entrega y te muestra el costo de envío antes de confirmar. Si no llegamos, puedes elegir retiro en el local."],
  ["¿Cómo puedo pagar?", "En efectivo al recibir, o con QR subiendo la imagen del comprobante. Las empresas con crédito aprobado pueden pagar dentro de su plazo."],
  ["¿Qué pasa si no estoy en casa?", "El repartidor registra el intento y te avisamos. Luego reprogramamos la entrega o la pasamos a retiro, según lo que prefieras."],
  ["¿Puedo cancelar mi pedido?", "Sí, desde «Mis pedidos», mientras todavía no haya salido a reparto. Si ya pagaste, registramos la devolución de tu dinero."],
  ["¿Cómo devuelvo los botellones?", "Entrégalos vacíos al repartidor cuando recibas tu recarga. Queda registrado en tu cuenta."],
];

export default function Envios() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: preguntas.map(([pregunta, respuesta]) => ({
      "@type": "Question",
      name: pregunta,
      acceptedAnswer: { "@type": "Answer", text: respuesta },
    })),
  };

  return (
    <Marco>
      <main className={s.pagina}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializarJsonLd(faqJsonLd) }} />
        <header className={s.portada}>
          <div>
            <h1>Tu pedido,<br /><em>donde lo necesites.</em></h1>
            <p>Te lo llevamos a domicilio o lo retiras en el local. Sigue cada paso de tu pedido desde tu cuenta.</p>
            <div className={s.botones}>
              <Link href="/catalogo" className={s.botonClaro}>Hacer un pedido <Icono nombre="flecha" /></Link>
              <Link href="/pedidos" className={s.botonBorde}>Ver mis pedidos</Link>
            </div>
          </div>
          <div className={s.fotos} aria-hidden="true">
            <span><Image src="/catalogo-oficial/botellon-20l.webp" alt="" fill sizes="300px" priority /></span>
            <span><Image src="/catalogo-oficial/botella-2l.webp" alt="" fill sizes="220px" /></span>
          </div>
        </header>

        <section className={s.bloque} aria-labelledby="modos">
          <div className={s.titulo}><h2 id="modos">Elige cómo recibirlo</h2><p>Lo eliges al hacer tu pedido.</p></div>
          <div className={s.modos}>
            <article className={s.modo} data-destacado>
              <h3><span className={s.icono}><Icono nombre="envio" /></span>Entrega a domicilio</h3>
              <ul>
                <li>Marcas tu dirección en el mapa y dejas una referencia.</li>
                <li>Ves el costo de envío de tu zona antes de confirmar.</li>
                <li>Indicas quién recibe y un teléfono de contacto.</li>
              </ul>
            </article>
            <article className={s.modo}>
              <h3><span className={s.icono}><Icono nombre="persona" /></span>Retiro en el local</h3>
              <ul>
                <li>Sin costo de envío.</li>
                <li>Te avisamos cuando tu pedido está listo para retirar.</li>
                <li>Útil si tu dirección está fuera de las zonas de entrega.</li>
              </ul>
            </article>
          </div>
        </section>

        <div className={`${s.bloque} ${s.dosColumnas}`}>
          <section aria-labelledby="seguimiento">
            <div className={s.titulo}><h2 id="seguimiento">Así avanza tu pedido</h2><p>Cada cambio aparece en «Mis pedidos».</p></div>
            <ol className={s.estados}>
              {estados.map(e => <li key={e.titulo}><span><Icono nombre={e.icono} /></span><div><h3>{e.titulo}</h3><p>{e.texto}</p></div></li>)}
            </ol>
          </section>
          <section aria-labelledby="preguntas">
            <div className={s.titulo}><h2 id="preguntas">Preguntas frecuentes</h2></div>
            <div className={s.preguntas}>
              {preguntas.map(([p, r], i) => <details key={p} open={i === 0}><summary>{p}</summary><p>{r}</p></details>)}
            </div>
          </section>
        </div>

        <section className={s.cierre}>
          <div><h2>¿Ya sabes qué necesitas?</h2><p>Arma tu pedido en el catálogo.</p></div>
          <Link href="/catalogo" className={s.boton}>Ir al catálogo <Icono nombre="flecha" /></Link>
        </section>
      </main>
    </Marco>
  );
}
