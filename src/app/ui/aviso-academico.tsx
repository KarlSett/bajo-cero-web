"use client";

import { useEffect, useRef, useState } from "react";
import s from "./aviso-academico.module.css";

const CLAVE = "bajocero-aviso-academico-v1";

export default function AvisoAcademico() {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(CLAVE) === "1") return;
    } catch {
      // Si el navegador bloquea sessionStorage, igualmente se muestra una vez por carga.
    }
    const id = window.requestAnimationFrame(() => setVisible(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (visible && !d.open) {
      d.showModal();
    } else if (!visible && d.open) {
      d.close();
    }
  }, [visible]);

  function aceptar() {
    try {
      sessionStorage.setItem(CLAVE, "1");
    } catch {
      // Ignorar si el almacenamiento no está disponible.
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <dialog
      ref={dialogo}
      className={s.dialogo}
      aria-labelledby="titulo-aviso-academico"
      aria-describedby="detalle-aviso-academico"
      onCancel={(e) => {
        e.preventDefault();
        aceptar();
      }}
      onClick={(e) => {
        if (e.target === dialogo.current) aceptar();
      }}
    >
      <div className={s.franja}>
        <span className={s.insignia}>
          <span className={s.punto} aria-hidden="true" />
          Aviso académico
        </span>
        <button type="button" className={s.cerrar} aria-label="Cerrar aviso" onClick={aceptar}>
          ✕
        </button>
      </div>

      <div className={s.cuerpo}>
        <h2 id="titulo-aviso-academico">Sitio web con valor académico</h2>
        <p id="detalle-aviso-academico">
          Esta página de <strong>Bajo Cero</strong> fue desarrollada exclusivamente con fines educativos como proyecto
          universitario. Los productos, pedidos, entregas, comprobantes y pagos mostrados son{" "}
          <strong>simulados y no corresponden a servicios reales</strong>.
        </p>
        <div className={s.nota}>
          No ingreses datos financieros reales ni realices transferencias o pagos a partir de esta demostración.
        </div>
        <div className={s.pie}>
          <button type="button" className={s.boton} onClick={aceptar}>
            Entendido, continuar
          </button>
        </div>
      </div>
    </dialog>
  );
}
