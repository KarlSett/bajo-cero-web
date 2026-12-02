"use client";
import { useRef, useState, type PointerEvent } from "react";
import type { Punto } from "@/negocio/tipos";
import { salidaDemo } from "@/negocio/acciones/reparto";
import s from "./gestion.module.css";

const MOSAICO = 256;
const ALTO = 320;
const ANCHO = 1600;

/** Proyección Web Mercator: convierte entre coordenadas y píxeles del mapa. */
const aPixel = ({ lat, lng }: Punto, zoom: number) => {
  const escala = MOSAICO * 2 ** zoom;
  const seno = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * escala, y: (0.5 - Math.log((1 + seno) / (1 - seno)) / (4 * Math.PI)) * escala };
};
const aPunto = (x: number, y: number, zoom: number): Punto => {
  const escala = MOSAICO * 2 ** zoom;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / escala))) * 180) / Math.PI;
  return { lat: Number(lat.toFixed(6)), lng: Number(((x / escala) * 360 - 180).toFixed(6)) };
};

type Props = {
  puntos?: Punto[];
  zonas?: Punto[][];
  ruta?: boolean;
  elegir?: (punto: Punto) => void;
  descripcion: string;
};

/** Mapa ligero de OpenStreetMap: se arrastra, se acerca y permite marcar puntos. */
export default function Mapa({ puntos = [], zonas = [], ruta = false, elegir, descripcion }: Props) {
  const [zoom, setZoom] = useState(13);
  const [centro, setCentro] = useState<Punto>(puntos[0] ?? salidaDemo);
  const lienzo = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ x: number; y: number; origen: { x: number; y: number }; movido: boolean } | null>(null);

  const medio = aPixel(centro, zoom);
  const izquierda = medio.x - ANCHO / 2;
  const arriba = medio.y - ALTO / 2;
  const ubicar = (punto: Punto) => {
    const { x, y } = aPixel(punto, zoom);
    return { x: x - izquierda, y: y - arriba };
  };
  const trazo = (lista: Punto[]) => lista.map(p => Object.values(ubicar(p)).join(",")).join(" ");
  const mosaicos = [];
  for (let x = Math.floor(izquierda / MOSAICO); x <= Math.floor((izquierda + ANCHO) / MOSAICO); x++) {
    for (let y = Math.floor(arriba / MOSAICO); y <= Math.floor((arriba + ALTO) / MOSAICO); y++) mosaicos.push({ x, y });
  }

  function mover(e: PointerEvent) {
    const inicio = arrastre.current;
    if (!inicio) return;
    const dx = e.clientX - inicio.x;
    const dy = e.clientY - inicio.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) inicio.movido = true;
    if (inicio.movido) setCentro(aPunto(inicio.origen.x - dx, inicio.origen.y - dy, zoom));
  }
  function soltar(e: PointerEvent) {
    const inicio = arrastre.current;
    arrastre.current = null;
    if (!inicio || inicio.movido || !elegir || !lienzo.current) return;
    const caja = lienzo.current.getBoundingClientRect();
    elegir(aPunto(medio.x + e.clientX - caja.left - caja.width / 2, medio.y + e.clientY - caja.top - caja.height / 2, zoom));
  }

  return (
    <div className={s.mapa} role="group" aria-label={descripcion}>
      <div
        ref={lienzo} className={s.mapaLienzo} data-elegir={!!elegir || undefined}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); arrastre.current = { x: e.clientX, y: e.clientY, origen: medio, movido: false }; }}
        onPointerMove={mover} onPointerUp={soltar} onPointerCancel={() => { arrastre.current = null; }}
      >
        <div className={s.mapaCapa} style={{ width: ANCHO, height: ALTO }}>
          {mosaicos.map(({ x, y }) => (
            // eslint-disable-next-line @next/next/no-img-element -- Los mosaicos del mapa no deben pasar por el optimizador de imágenes.
            <img key={`${zoom}-${x}-${y}`} src={`https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`} alt="" draggable={false} width={MOSAICO} height={MOSAICO} style={{ left: x * MOSAICO - izquierda, top: y * MOSAICO - arriba }} />
          ))}
          <svg width={ANCHO} height={ALTO} aria-hidden="true">
            {zonas.map((zona, i) => <polygon key={i} points={trazo(zona)} />)}
            {ruta && <polyline points={trazo([salidaDemo, ...puntos])} />}
            {puntos.map((punto, i) => {
              const { x, y } = ubicar(punto);
              return <g key={i}><circle cx={x} cy={y} r={ruta ? 13 : 9} />{ruta && <text x={x} y={y + 4}>{i + 1}</text>}</g>;
            })}
          </svg>
        </div>
      </div>
      <div className={s.mapaZoom}>
        <button type="button" aria-label="Acercar" disabled={zoom >= 18} onClick={() => setZoom(zoom + 1)}>+</button>
        <button type="button" aria-label="Alejar" disabled={zoom <= 10} onClick={() => setZoom(zoom - 1)}>−</button>
      </div>
      <a className={s.mapaCreditos} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    </div>
  );
}
