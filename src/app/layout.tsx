import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import Tema from "./ui/tema";

export const metadata: Metadata = {
  title: "BajoCero",
  description: "Frontend web del sistema BajoCero",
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
