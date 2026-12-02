"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import s from "./centro.module.css";
export default function Dialogo({ titulo, children, cerrar, ocupado = false }: { titulo: string; children: ReactNode; cerrar: () => void; ocupado?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialogo = ref.current;
    dialogo?.showModal();
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { dialogo?.close(); document.body.style.overflow = anterior; };
  }, []);
  return <dialog ref={ref} className={s.dialogo} aria-labelledby={id} onCancel={e => { e.preventDefault(); if (!ocupado) cerrar(); }}><header><div><p className={s.etiqueta}>BAJO CERO / EQUIPO</p><h2 id={id}>{titulo}</h2></div><button type="button" className={s.iconButton} onClick={cerrar} disabled={ocupado} aria-label="Cerrar ventana">×</button></header>{children}</dialog>;
}
