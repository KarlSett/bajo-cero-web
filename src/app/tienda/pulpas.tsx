"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef,useState,type KeyboardEvent } from "react";
import { useCatalogo } from "./catalogo";
import { productos as oficiales, moneda } from "./datos";
import { useTienda } from "./interacciones";
import Icono from "./icono";
import styles from "./tienda.module.css";

const sabores = [
  {id:"pulpa-frutilla",nombre:"Frutilla",color:"#d57883",ancho:274,alto:160},
  {id:"pulpa-tumbo",nombre:"Tumbo",color:"#cbaa52",ancho:248,alto:144},
  {id:"pulpa-durazno",nombre:"Durazno",color:"#dea16a",ancho:248,alto:160},
  {id:"pulpa-guayaba",nombre:"Guayaba",color:"#c9907c",ancho:248,alto:159},
  {id:"pulpa-pina",nombre:"Piña",color:"#d6bd63",ancho:240,alto:152},
  {id:"pulpa-maracuya",nombre:"Maracuyá",color:"#bf9d55",ancho:248,alto:136},
];
export default function Pulpas() {
  const { productos }=useCatalogo();
  const [indice,setIndice]=useState(0);
  const { abrirProducto,agregar,ultimoAgregado }=useTienda();
  const botones=useRef<(HTMLButtonElement|null)[]>([]);
  const sabor=sabores[indice]; const producto=(productos.find(p=>p.id===sabor.id) ?? oficiales.find(p=>p.id===sabor.id))!;
  function teclado(e:KeyboardEvent<HTMLButtonElement>) {
    let siguiente=indice;
    if(e.key==="ArrowRight")siguiente=(indice+1)%sabores.length;
    else if(e.key==="ArrowLeft")siguiente=(indice+sabores.length-1)%sabores.length;
    else if(e.key==="Home")siguiente=0;
    else if(e.key==="End")siguiente=sabores.length-1;
    else return;
    e.preventDefault();setIndice(siguiente);botones.current[siguiente]?.focus();
  }
  return <section className={styles.pulpasEstudio} data-revelar><div className={styles.pulpasTexto}><p className={styles.etiqueta}>TAMBIÉN SOMOS FRUTA</p><h2>Tu jugo de hoy.<br /><em>Tu postre de mañana.</em></h2><p>Seis sabores de pulpa congelada, en porciones de 200 g. Elige el tuyo y conoce la presentación real del catálogo.</p><div className={styles.saboresPulpas} role="tablist" aria-label="Elegir sabor de pulpa">{sabores.map((s,i)=><button ref={e=>{botones.current[i]=e;}} key={s.id} id={`sabor-${i}`} type="button" role="tab" aria-selected={indice===i} aria-controls="pulpa-elegida" tabIndex={indice===i?0:-1} onKeyDown={teclado} onClick={()=>setIndice(i)}><span style={{background:s.color}} />{s.nombre}</button>)}</div><Link href="/catalogo?categoria=Pulpas%20de%20fruta" className={styles.enlaceFlecha}>Ver todas las pulpas <Icono nombre="flecha" /></Link></div>
    <div className={styles.pulpaElegida} id="pulpa-elegida" role="tabpanel" aria-labelledby={`sabor-${indice}`} tabIndex={0}><div className={styles.pulpaFicha} key={producto.id}><div className={styles.pulpaFichaArriba}><span>PULPA CONGELADA</span><span>200 g</span></div><button type="button" className={styles.pulpaImagenBoton} aria-haspopup="dialog" aria-label={`Ver ${producto.nombre}`} onClick={()=>abrirProducto(producto.id)}><Image src={producto.imagen} alt={`${producto.nombre}, envase original de 200 g`} width={sabor.ancho} height={sabor.alto} quality={90} sizes="(max-width:600px) 260px, 300px" /><span>Ver presentación ↗</span></button><div className={styles.pulpaFichaNombre}><div><small>EL SABOR QUE ELIGES</small><h3>{sabor.nombre}</h3></div><strong>{moneda(producto.precio)}</strong></div><p>Para jugos, batidos, postres y helados.</p><button type="button" className={styles.botonPulpa} data-agregado={ultimoAgregado===producto.id || undefined} onClick={()=>agregar(producto,1)}>{ultimoAgregado===producto.id ? "Agregado ✓" : "Agregar a mi carrito"}<Icono nombre="carrito" /></button></div><p className={styles.pulpaAclaracion}>Fotografía original · Precio del catálogo · Disponibilidad por confirmar</p></div>
  </section>;
}
