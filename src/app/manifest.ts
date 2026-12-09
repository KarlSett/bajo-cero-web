import type { MetadataRoute } from "next";
import { SITIO } from "@/lib/sitio";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITIO.tituloBase,
    short_name: SITIO.nombre,
    description: SITIO.descripcion,
    start_url: "/",
    display: "standalone",
    lang: "es-BO",
    background_color: "#ffffff",
    theme_color: "#07131e",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
