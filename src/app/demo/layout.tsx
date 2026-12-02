import type { Metadata } from "next";
import type { ReactNode } from "react";
import Marco from "../tienda/marco";

export const metadata: Metadata = { title: "Bajo Cero", robots: { index: false } };

export default function LayoutDemo({ children }: { children: ReactNode }) {
  return <Marco>{children}</Marco>;
}
