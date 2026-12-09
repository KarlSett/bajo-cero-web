import type { Metadata } from "next";
import type { ReactNode } from "react";
import Marco from "../tienda/marco";

export const metadata: Metadata = { title: "Demostración cliente", robots: { index: false, follow: false } };

export default function LayoutDemo({ children }: { children: ReactNode }) {
  return <Marco>{children}</Marco>;
}
