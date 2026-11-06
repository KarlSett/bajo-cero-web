"use client";

export default function Tema() {
  function alternar() {
    const raiz = document.documentElement;
    raiz.dataset.tema = raiz.dataset.tema === "oscuro" ? "claro" : "oscuro";
    try { localStorage.setItem("bajocero-tema", raiz.dataset.tema); } catch {}
  }

  return (
    <button type="button" className="cambiar-tema" onClick={alternar} aria-label="Cambiar entre modo claro y oscuro">
      <span className="icono-tema" aria-hidden="true" />
      <span className="tema-claro">Modo oscuro</span>
      <span className="tema-oscuro">Modo claro</span>
    </button>
  );
}
