"use client";

import { usePathname } from "next/navigation";

export default function Tema({ compacto = false }: { compacto?: boolean }) {
  const ruta = usePathname();
  if (!compacto && ruta.startsWith("/panel")) return null;
  function alternar() {
    const raiz = document.documentElement;
    raiz.dataset.tema = raiz.dataset.tema === "oscuro" ? "claro" : "oscuro";
    try { localStorage.setItem("bajocero-tema", raiz.dataset.tema); } catch {}
  }

  if (!compacto && !ruta.startsWith("/panel") && ruta !== "/login" && ruta !== "/registro") return null;
  return (
    <button type="button" className="cambiar-tema" data-compacto={compacto || undefined} onClick={alternar} aria-label="Cambiar entre modo claro y oscuro" title="Cambiar entre modo claro y oscuro">
      <span className="icono-tema" aria-hidden="true" />
      <span className="tema-claro">Modo oscuro</span>
      <span className="tema-oscuro">Modo claro</span>
    </button>
  );
}
