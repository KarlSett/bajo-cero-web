import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import { SITIO, urlSitio } from "@/lib/sitio";
import "./globals.css";
import AvisoAcademico from "./ui/aviso-academico";
import Tema from "./ui/tema";

export const metadata: Metadata = {
  // Dirección pública para las imágenes de vista previa al compartir el enlace.
  metadataBase: new URL(urlSitio()),
  title: {
    default: SITIO.tituloBase,
    template: `%s | ${SITIO.nombre}`,
  },
  description: SITIO.descripcion,
  keywords: [
    "Bajo Cero",
    "agua de mesa Sucre",
    "agua purificada Chuquisaca",
    "botellón de agua 20 litros",
    "recarga de botellón",
    "hielo en cubitos Bolivia",
    "pulpas de fruta congeladas",
    "agua saborizada",
    "dispensador de agua",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: SITIO.idioma,
    siteName: SITIO.nombre,
    title: SITIO.tituloBase,
    description: SITIO.descripcion,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: SITIO.tituloBase,
    description: SITIO.descripcion,
  },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }
    : {}),
};

// Color de la barra del navegador en el celular, según el tema del sistema.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#07131e" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning data-scroll-behavior="smooth">
      <body>
        <Script id="bajocero-tema-inicial" src="/tema-inicial.js" strategy="beforeInteractive" />
        {children}
        <AvisoAcademico />
        <Tema />
      </body>
    </html>
  );
}
