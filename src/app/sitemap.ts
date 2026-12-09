import type { MetadataRoute } from "next";
import { urlSitio } from "@/lib/sitio";
import { productos } from "./tienda/datos";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = urlSitio();
  const ahora = new Date();

  const paginas: MetadataRoute.Sitemap = [
    {
      url: base,
      lastModified: ahora,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${base}/catalogo`,
      lastModified: ahora,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${base}/mayorista`,
      lastModified: ahora,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${base}/envios`,
      lastModified: ahora,
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];

  const fichas: MetadataRoute.Sitemap = productos.map((p) => ({
    url: `${base}/catalogo/${p.id}`,
    lastModified: ahora,
    changeFrequency: "weekly",
    priority: 0.7,
    images: [`${base}${p.imagen}`],
  }));

  return [...paginas, ...fichas];
}
