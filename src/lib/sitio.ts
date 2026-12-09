/**
 * Utilidades de URL pública y metadatos compartidos de Bajo Cero.
 * Prioriza NEXT_PUBLIC_SITE_URL (dominio definitivo) y cae al dominio de Vercel o localhost.
 */
export function urlSitio(): string {
  const configurada = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configurada) {
    const conProtocolo = /^https?:\/\//i.test(configurada) ? configurada : `https://${configurada}`;
    return conProtocolo.replace(/\/+$/, "");
  }
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//i, "").replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

export const SITIO = {
  nombre: "Bajo Cero",
  tituloBase: "Bajo Cero | Agua de mesa, hielo y pulpas en Chuquisaca",
  descripcion:
    "Agua de mesa purificada, aguas saborizadas, hielo en cubitos, pulpas de fruta y dispensadores de una empresa chuquisaqueña. Haz tu pedido en línea con entrega a domicilio o retiro en local.",
  idioma: "es_BO",
  region: "Chuquisaca",
  ciudad: "Sucre",
  pais: "BO",
  moneda: "BOB",
} as const;

/** Serializa JSON-LD escapando '<' según la guía oficial de Next.js 16. */
export function serializarJsonLd(datos: unknown): string {
  return JSON.stringify(datos).replace(/</g, "\\u003c");
}
