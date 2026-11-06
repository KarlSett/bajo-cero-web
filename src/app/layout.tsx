import type { Metadata } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import "./globals.css";
import Tema from "./ui/tema";

export const metadata: Metadata = {
  title: "Bajo Cero | Agua de mesa y derivados",
  description: "Conoce el catálogo oficial de Bajo Cero. Agua de mesa, saborizadas, hielo y pulpas de fruta de una empresa chuquisaqueña.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <Script id="bajocero-tema-inicial" src="/tema-inicial.js" strategy="beforeInteractive" />
        {children}
        <Tema />
      </body>
    </html>
  );
}
