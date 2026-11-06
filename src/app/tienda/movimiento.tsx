"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./tienda.module.css";

export default function Movimiento({ children }: { children: ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const elemento = raiz.current;
    if (!elemento || !("IntersectionObserver" in window)) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const elementos = Array.from(elemento.querySelectorAll<HTMLElement>("[data-revelar]"));
    const observador = new IntersectionObserver(entradas => {
      for (const entrada of entradas) if (entrada.isIntersecting) { (entrada.target as HTMLElement).dataset.visible = "true"; observador.unobserve(entrada.target); }
    }, { threshold: .03, rootMargin: "0px 0px 80px 0px" });
    if (!media.matches) {
      for (const e of elementos) { if (e.getBoundingClientRect().top < window.innerHeight) e.dataset.visible = "true"; else observador.observe(e); }
      elemento.dataset.movimiento = "activo";
    }
    const cambiar = () => { if (media.matches) { delete elemento.dataset.movimiento; observador.disconnect(); } };
    media.addEventListener("change", cambiar);
    return () => { observador.disconnect(); media.removeEventListener("change", cambiar); delete elemento.dataset.movimiento; };
  }, []);
  return <div className={styles.movimiento} ref={raiz}>{children}</div>;
}
