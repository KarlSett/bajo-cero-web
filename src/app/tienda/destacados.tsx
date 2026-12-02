"use client";

import { useCatalogo } from "./catalogo";
import { productos as oficiales, moneda } from "./datos";
import { useTienda } from "./interacciones";
import Foto from "./foto-producto";
import Icono from "./icono";
import styles from "./tienda.module.css";
const ids = ["botellon-20-recarga","botella-600-normal","hielo-15","pulpa-maracuya"];
export default function Destacados() {
  const { productos } = useCatalogo();
  const { abrirProducto, agregar, ultimoAgregado } = useTienda();
  return <div className={styles.grillaProductos}>{ids.map(id => {
    const p=(productos.find(x=>x.id===id) ?? oficiales.find(x=>x.id===id))!;
    return <article className={styles.producto} key={p.id}><button type="button" className={styles.productoFotoBoton} aria-haspopup="dialog" aria-label={`Ver ${p.nombre}`} onClick={()=>abrirProducto(p.id)}><Foto producto={p} portada /><span className={styles.verDetalle}>Vista rápida ↗</span></button><div className={styles.productoDatos}><small>{p.presentacion}</small><h3><button type="button" className={styles.nombreProductoBoton} onClick={()=>abrirProducto(p.id)}>{p.nombre}</button></h3><div className={styles.destacadoPrecio}><strong>{moneda(p.precio)}</strong><button type="button" className={styles.agregarRedondo} data-agregado={ultimoAgregado===p.id || undefined} aria-label={`Agregar ${p.nombre} al carrito`} onClick={()=>agregar(p,1)}>{ultimoAgregado===p.id ? "✓" : <Icono nombre="carrito" />}</button></div></div></article>;
  })}</div>;
}
