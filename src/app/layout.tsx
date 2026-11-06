import type { Metadata } from "next";
import type { ReactNode } from "react";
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
        <script dangerouslySetInnerHTML={{ __html: 'try{const t=localStorage.getItem("bajocero-tema");document.documentElement.dataset.tema=t==="oscuro"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches)?"oscuro":"claro"}catch{}' }} />
        {children}
        <Tema />
      </body>
    </html>
  );
}
