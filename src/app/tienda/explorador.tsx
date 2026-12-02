"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useCatalogo } from "./catalogo";
import { productos as oficiales, moneda } from "./datos";
import Icono from "./icono";
import styles from "./tienda.module.css";

const opciones = [
  { id:"botellon-20-recarga",nombre:"Agua de mesa",numero:"01",titulo:"La de todos\nlos días.",detalle:"Del primer vaso de la mañana al último de la noche. Botellones retornables, recargas y botellas para llevar.",foto:"equipo-20l",categoria:"Agua de mesa",tono:"agua" },
  { id:"agua-saborizada",nombre:"Saborizadas",numero:"02",titulo:"Un cambio\nde sabor.",detalle:"Manzana, durazno, limón, fresa, pomelo, mandarina y naranja. Botellas de 600 ml, en packs de seis.",foto:"saborizada",categoria:"Agua saborizada",tono:"sabor" },
  { id:"hielo-15",nombre:"Hielo",numero:"03",titulo:"Que no falte\nel hielo.",detalle:"Cubitos para tus bebidas y para compartir. Presentaciones de 1,2 y 1,5 kg, con la marca que conoces.",foto:"hielo-15",categoria:"Hielo",tono:"hielo" },
  { id:"pulpa-maracuya",nombre:"Pulpas de fruta",numero:"04",titulo:"La fruta,\na tu manera.",detalle:"Seis sabores en pulpas congeladas de 200 g. Para tus jugos, tus postres y esa receta que quieres probar.",foto:"pulpa-maracuya",categoria:"Pulpas de fruta",tono:"fruta" },
];

export default function Explorador() {
  const { productos } = useCatalogo();
  const [activo, setActivo] = useState(0);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const escenario = useRef<HTMLDivElement>(null);
  const fotograma = useRef<number | null>(null);
  const puntero = useRef({ x:0, y:0 });
  useEffect(() => () => { if (fotograma.current !== null) cancelAnimationFrame(fotograma.current); }, []);
  const elegida = opciones[activo];
  const dimensiones: Record<string, { ancho:number; alto:number }> = { "equipo-20l":{ancho:355,alto:784}, saborizada:{ancho:104,alto:296}, "hielo-15":{ancho:261,alto:321}, "pulpa-maracuya":{ancho:248,alto:136} };
  const dimension = dimensiones[elegida.foto];
  const producto = (productos.find(p => p.id === elegida.id) ?? oficiales.find(p => p.id === elegida.id))!;
  function navegar(e: KeyboardEvent<HTMLButtonElement>) {
    let siguiente = activo;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") siguiente = (activo + 1) % opciones.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") siguiente = (activo + opciones.length - 1) % opciones.length;
    else if (e.key === "Home") siguiente = 0;
    else if (e.key === "End") siguiente = opciones.length - 1;
    else return;
    e.preventDefault(); setActivo(siguiente); botones.current[siguiente]?.focus();
  }
  function inclinar(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    puntero.current = { x:e.clientX, y:e.clientY };
    if (fotograma.current !== null) return;
    fotograma.current = requestAnimationFrame(() => {
      fotograma.current = null;
      const elemento = escenario.current;
      if (!elemento) return;
      const rect = elemento.getBoundingClientRect();
      elemento.style.setProperty("--giro-x",`${((puntero.current.y-rect.top)/rect.height-.5)*-8}deg`);
      elemento.style.setProperty("--giro-y",`${((puntero.current.x-rect.left)/rect.width-.5)*10}deg`);
    });
  }
  return <section className={styles.explorador} id="descubrir" data-revelar>
    <div className={styles.exploradorArriba}><p className={styles.etiqueta}>CUATRO FORMAS DE SER BAJO CERO</p><span>Elige. Explora. Encuentra la tuya.</span></div>
    <div className={styles.exploradorTabs} role="tablist" aria-label="Explorar familias de productos">{opciones.map((o,i) => <button key={o.id} id={`familia-tab-${i}`} ref={e => { botones.current[i] = e; }} type="button" role="tab" aria-selected={activo === i} aria-controls="familia-panel" tabIndex={activo === i ? 0 : -1} onKeyDown={navegar} onClick={() => setActivo(i)}><span>{o.numero}</span>{o.nombre}<Icono nombre="flecha" /></button>)}</div>
    <div className={styles.exploradorPanel} id="familia-panel" role="tabpanel" aria-labelledby={`familia-tab-${activo}`} data-tono={elegida.tono} tabIndex={0}>
      <div key={elegida.id + "texto"} className={styles.exploradorTexto}><p className={styles.exploradorNumero}>/ {elegida.numero}</p><h2>{elegida.titulo.split("\n").map((linea,i) => <span key={linea} data-linea={i}>{linea}</span>)}</h2><p>{elegida.detalle}</p><Link href={`/catalogo?categoria=${encodeURIComponent(elegida.categoria)}`} className={styles.botonPrincipal}>Ver {elegida.nombre.toLowerCase()} <Icono nombre="flecha" /></Link><span className={styles.exploradorFuente}>Productos y fotografías del catálogo oficial.</span></div>
      <div ref={escenario} className={styles.exploradorEscena} onPointerMove={inclinar} onPointerLeave={() => { if (fotograma.current !== null) { cancelAnimationFrame(fotograma.current); fotograma.current = null; } escenario.current?.style.setProperty("--giro-x","0deg"); escenario.current?.style.setProperty("--giro-y","0deg"); }}><div className={styles.circulosProducto} aria-hidden="true"><span /><span /></div><div key={elegida.foto} className={styles.exploradorFoto}><Image src={`/catalogo-oficial/${elegida.foto}.webp`} alt={elegida.nombre + " Bajo Cero, fotografía oficial"} width={dimension.ancho} height={dimension.alto} quality={elegida.tono === "fruta" ? 90 : 85} sizes="(max-width:700px) 260px, 355px" /></div><div className={styles.productoFlotante} key={producto.id}><span>{producto.presentacion}</span><strong>{moneda(producto.precio)}</strong><small>{producto.nombre}</small></div><span className={styles.exploradorDecoracion} aria-hidden="true">{elegida.numero}</span></div>
    </div>
  </section>;
}
