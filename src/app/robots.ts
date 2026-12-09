import type { MetadataRoute } from "next";
import { urlSitio } from "@/lib/sitio";

export default function robots(): MetadataRoute.Robots {
  const base = urlSitio();
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/catalogo", "/mayorista", "/envios"],
      disallow: [
        "/api/",
        "/panel",
        "/panel/",
        "/demo",
        "/demo/",
        "/login",
        "/registro",
        "/auth/",
        "/cuenta",
        "/carrito",
        "/checkout",
        "/compras",
        "/pedidos",
        "/pedidos/",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
