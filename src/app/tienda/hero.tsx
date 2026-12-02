"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import Icono from "./icono";
import Marca from "./marca";
import styles from "./tienda.module.css";

export default function Hero() {
  const video = useRef<HTMLVideoElement>(null);
  const seccion = useRef<HTMLElement>(null);
  const pausaManual = useRef(false);
  const enPantalla = useRef(true);
  const fotograma = useRef<number | null>(null);
  const posicion = useRef({ x: 0, y: 0 });
  const [reproduciendo, setReproduciendo] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const actual = video.current;
    if (!actual) return;
    const conexion = navigator as Navigator & { connection?: { saveData?: boolean } };
    const sincronizar = () => {
      if (media.matches || conexion.connection?.saveData || document.hidden || !enPantalla.current || pausaManual.current) actual.pause();
      else actual.play().catch(() => {});
    };
    const observador = new IntersectionObserver(entradas => {
      enPantalla.current = entradas[0]?.isIntersecting ?? true;
      if (seccion.current) seccion.current.dataset.enPantalla = String(enPantalla.current);
      sincronizar();
    }, { threshold: .05 });
    if (seccion.current) observador.observe(seccion.current);
    sincronizar();
    media.addEventListener("change", sincronizar);
    document.addEventListener("visibilitychange", sincronizar);
    return () => { media.removeEventListener("change", sincronizar); document.removeEventListener("visibilitychange", sincronizar); observador.disconnect(); actual.pause(); if (fotograma.current !== null) cancelAnimationFrame(fotograma.current); };
  }, []);

  function mover(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    posicion.current = { x: e.clientX, y: e.clientY };
    if (fotograma.current !== null) return;
    fotograma.current = requestAnimationFrame(() => {
      fotograma.current = null;
      const elemento = seccion.current;
      if (!elemento) return;
      const rect = elemento.getBoundingClientRect();
      elemento.style.setProperty("--puntero-x", `${((posicion.current.x - rect.left) / rect.width - .5) * 16}px`);
      elemento.style.setProperty("--puntero-y", `${((posicion.current.y - rect.top) / rect.height - .5) * 12}px`);
    });
  }
  // Bajada suave hasta la siguiente sección (sin animación si la persona prefiere menos movimiento).
  function bajar(evento: { preventDefault: () => void }) {
    const destino = document.getElementById("descubrir");
    if (!destino) return;
    evento.preventDefault();
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    destino.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", "#descubrir");
  }
  async function alternar() {
    const actual = video.current;
    if (!actual) return;
    if (actual.paused) { try { pausaManual.current = false; await actual.play(); setError(false); } catch { setError(true); } }
    else { pausaManual.current = true; actual.pause(); }
  }
  return <><link rel="preload" as="image" href="/tienda/portada-poster.webp" fetchPriority="high" /><link rel="preload" as="image" href="/marca/logo-original.webp" /><section ref={seccion} className={styles.heroCine} aria-label="Bienvenido a Bajo Cero" onPointerMove={mover} onPointerLeave={() => { if (fotograma.current !== null) { cancelAnimationFrame(fotograma.current); fotograma.current = null; } seccion.current?.style.setProperty("--puntero-x", "0px"); seccion.current?.style.setProperty("--puntero-y", "0px"); }}>
    <video ref={video} data-reproduciendo={reproduciendo || undefined} className={styles.videoOriginal} loop muted playsInline preload="none" poster="/tienda/portada-poster.webp" onPlay={() => setReproduciendo(true)} onPause={() => setReproduciendo(false)} onError={() => setError(true)} aria-hidden="true"><source src="/tienda/portada.mp4" type="video/mp4" /></video>
    <div className={styles.veloCine} />
    <div className={styles.orbitasHero} aria-hidden="true"><span /><span /><span /></div>
    <div className={styles.heroCentro}>
      
      <h1 className={styles.tituloMarca}><span className={styles.soloLectura}>Bajo Cero · Agua purificada y derivados</span><Marca tono="claro" decorativa grande /></h1>
      <p className={styles.cineDescripcion}>El agua de casa.<br /><span>Y todo lo que la acompaña.</span></p>
      <div className={styles.cineBotones}><Link href="/catalogo" className={styles.botonCine}>Explorar productos <Icono nombre="flecha" /></Link><a href="#descubrir" className={styles.enlaceCine} onClick={bajar}>Conoce Bajo Cero <span>↓</span></a></div>
    </div>
    <div className={styles.cinePie}><div className={styles.controlVideo}><button type="button" onClick={alternar} aria-label={reproduciendo ? "Pausar video de portada" : "Reproducir video de portada"} aria-pressed={reproduciendo}><svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">{reproduciendo ? <path fill="currentColor" d="M5 4h3v12H5zm7 0h3v12h-3z" /> : <path fill="currentColor" d="m6 3 11 7-11 7z" />}</svg></button><span>{error ? "Video no disponible" : reproduciendo ? "Un momento de Bajo Cero" : "Video en pausa"}</span></div><a href="#descubrir" className={styles.desplazar} aria-label="Bajar a conocer Bajo Cero" onClick={bajar}><span className={styles.lineaScroll} /></a></div>
  </section></>;
}
