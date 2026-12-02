import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import "./globals.css";
import Tema from "./ui/tema";

const descripcion = "Agua de mesa, saborizadas, hielo y pulpas de fruta de una empresa chuquisaqueña. Pide en línea y recíbelo en tu puerta.";

export const metadata: Metadata = {
  // Dirección pública para las imágenes de vista previa al compartir el enlace.
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  title: "Bajo Cero | Agua de mesa y derivados",
  description: descripcion,
  openGraph: { type: "website", locale: "es_BO", siteName: "Bajo Cero", title: "Bajo Cero | Agua de mesa y derivados", description: descripcion },
  twitter: { card: "summary_large_image" },
};

// Color de la barra del navegador en el celular, según el tema del sistema.
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#07131e" }],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning data-scroll-behavior="smooth">
      <body>
        <Script id="bajocero-tema-inicial" src="/tema-inicial.js" strategy="beforeInteractive" />
        {children}
        <Tema />
      </body>
    </html>
  );
}
