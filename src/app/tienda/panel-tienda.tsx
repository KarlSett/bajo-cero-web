"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCatalogo } from "./catalogo";
import { moneda, type Producto } from "./datos";
import { useCarrito } from "./carrito";
import { useTienda } from "./interacciones";
import Icono from "./icono";
import styles from "./tienda.module.css";

function Detalle({ producto, cerrar }: { producto: Producto; cerrar: () => void }) {
  const [cantidad, setCantidad] = useState(1);
  const { agregar, ultimoAgregado } = useTienda();
  const { stock, promociones } = useCatalogo();
  const unidades = stock(producto.id);
  const agotado = unidades === 0;
  const maximo = unidades ?? 999;
  const ofertas = promociones.filter(p => p.productos.includes(producto.id));
  const tieneFicha = !producto.id.startsWith("fmt-");
  return <div className={styles.vistaRapidaGrid}>
    <div className={styles.vistaRapidaFoto} data-categoria={producto.categoria}><Image src={producto.imagen} alt={producto.nombre + ", fotografía original"} fill unoptimized={producto.imagen.startsWith("data:") || producto.imagen.startsWith("http")} quality={90} sizes="(max-width:700px) 80vw, 380px" /><span className={styles.fotoAutentica}>FOTOGRAFÍA DEL CATÁLOGO</span><a href={producto.imagen} target="_blank" rel="noreferrer">Ver foto original ↗</a></div>
    <div className={styles.vistaRapidaTexto}><p className={styles.etiqueta}>{producto.categoria}</p><h2 id="titulo-panel-tienda">{producto.nombre}</h2><p className={styles.presentacionDetalle}>{producto.presentacion}</p><p className={styles.descripcionDetalle}>{producto.descripcion}</p><p className={styles.precioDetalle}>{moneda(producto.precio)}<span>{producto.presentacion.startsWith("Pack") ? "por pack" : "por unidad"}</span></p>{unidades !== null && <p className={styles.stock} data-agotado={agotado || undefined}>{agotado ? "Sin stock por ahora" : `${unidades} disponibles`}</p>}{ofertas.map(o => <p key={o.id} className={styles.oferta}><strong>{o.nombre}</strong> {o.descripcion}</p>)}<div className={styles.detalleCompra}><div className={styles.cantidad}><button type="button" aria-label="Restar una unidad" disabled={cantidad <= 1} onClick={() => setCantidad(Math.max(1,cantidad-1))}>−</button><span aria-live="polite">{cantidad}</span><button type="button" aria-label="Sumar una unidad" disabled={cantidad >= maximo} onClick={() => setCantidad(Math.min(maximo,cantidad+1))}>+</button></div><button type="button" className={styles.botonPrincipal} disabled={agotado} data-agregado={ultimoAgregado === producto.id || undefined} onClick={() => agregar(producto,cantidad)}>{ultimoAgregado === producto.id ? "Agregado ✓" : "Agregar al carrito"}<Icono nombre="carrito" /></button></div><div className={styles.precaucionDetalle}><Icono nombre="escudo" /><p>El envío y las promociones se calculan al hacer el pedido.</p></div>{tieneFicha && <Link href={`/catalogo/${producto.id}`} onClick={cerrar} className={styles.verDocumento}>Ver ficha completa →</Link>}<a href={`/catalogo-oficial/catalogo-bajo-cero.pdf#page=${producto.pagina}`} target="_blank" rel="noreferrer" className={styles.verDocumento}>Consultar en el catálogo de la empresa ↗</a></div>
  </div>;
}

function CarritoLateral() {
  const { items, total, cantidad, cambiar } = useCarrito();
  const { cerrar, abrirProducto, ultimoAgregado } = useTienda();
  const { demo } = useCatalogo();
  const [error, setError] = useState("");
  function actualizar(id: string, valor: number) { if (!cambiar(id,valor)) setError("No se pudo actualizar el carrito. Inténtalo de nuevo."); else setError(""); }
  return <><header className={styles.cajonCabecera}><p className={styles.etiqueta}>TU SELECCIÓN</p><h2 id="titulo-panel-tienda">Mi carrito<span>{cantidad}</span></h2><p>{ultimoAgregado ? "Producto agregado. Puedes seguir explorando." : "Tus productos, a un paso de continuar."}</p></header>{error && <p className={`${styles.mensaje} ${styles.error}`} role="alert">{error}</p>}
    {items.length ? <><div className={styles.cajonLista}>{items.map(p => <article className={styles.cajonProducto} key={p.id} data-reciente={ultimoAgregado === p.id || undefined}><button type="button" className={styles.cajonFoto} aria-label={`Ver ${p.nombre}`} onClick={() => abrirProducto(p.id)}><Image src={p.imagen} alt="" fill unoptimized={p.imagen.startsWith("data:") || p.imagen.startsWith("http")} quality={85} sizes="82px" /></button><div className={styles.cajonProductoDatos}><button type="button" onClick={() => abrirProducto(p.id)}>{p.nombre}</button><p>{p.presentacion}</p><div className={styles.cajonControles}><div className={styles.cantidad}><button type="button" aria-label={`Restar ${p.nombre}`} onClick={() => actualizar(p.id,p.cantidad-1)}>−</button><span>{p.cantidad}</span><button type="button" disabled={p.cantidad >= 999} aria-label={`Sumar ${p.nombre}`} onClick={() => actualizar(p.id,p.cantidad+1)}>+</button></div><button className={styles.quitar} type="button" onClick={() => actualizar(p.id,0)}>Quitar</button></div></div><strong>{moneda(p.precio*p.cantidad)}</strong></article>)}</div><footer className={styles.cajonResumen}><div><span>Subtotal</span><strong>{moneda(total)}</strong></div><p>{demo ? "Las promociones y el envío se calculan en el siguiente paso." : "El envío se calcula al hacer tu pedido."}</p><Link href={demo ? "/demo/checkout" : "/checkout"} className={styles.botonPrincipal} onClick={cerrar}>{demo ? "Hacer mi pedido" : "Revisar mi selección"} <Icono nombre="flecha" /></Link><div className={styles.cajonEnlaces}><button type="button" onClick={cerrar}>Seguir explorando</button><Link href="/carrito" onClick={cerrar}>Ver carrito completo ↗</Link></div></footer></> : <div className={styles.cajonVacio}><Icono nombre="carrito" /><h3>Tu carrito está esperando.</h3><p>Elige un producto del catálogo y aparecerá aquí.</p><Link href="/catalogo" className={styles.botonPrincipal} onClick={cerrar}>Explorar productos <Icono nombre="flecha" /></Link></div>}
  </>;
}

export default function PanelTienda() {
  const { vista, cerrar, aviso } = useTienda();
  const { todosProductos } = useCatalogo();
  const dialogo = useRef<HTMLDialogElement>(null);
  const abierto = vista !== null;
  const tipo = vista?.tipo;
  const id = vista?.tipo === "producto" ? vista.id : "";
  const producto = todosProductos.find(p => p.id === id);
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (!abierto) { if (d.open) d.close(); return; }
    if (!d.open) d.showModal();
    const cuerpo = document.body;
    const overflow = cuerpo.style.overflow;
    const padding = cuerpo.style.paddingRight;
    const anchoBarra = window.innerWidth-document.documentElement.clientWidth;
    if (anchoBarra > 0) cuerpo.style.paddingRight = `${parseFloat(getComputedStyle(cuerpo).paddingRight) + anchoBarra}px`;
    cuerpo.style.overflow = "hidden";
    return () => { cuerpo.style.overflow = overflow; cuerpo.style.paddingRight = padding; if (d.open) d.close(); };
  }, [abierto]);
  useEffect(() => { if (tipo) dialogo.current?.querySelector<HTMLButtonElement>("[data-enfoque]")?.focus(); }, [tipo,id]);
  return <>{aviso && !abierto && <p className={styles.avisoFlotante} role="alert">{aviso}</p>}<dialog ref={dialogo} className={styles.ventanaTienda} data-vista={tipo || "carrito"} aria-labelledby="titulo-panel-tienda" onCancel={cerrar} onClose={e => { if (!e.currentTarget.open) cerrar(); }} onClick={e => { if (e.target !== e.currentTarget) return; const r=e.currentTarget.getBoundingClientRect(); if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) cerrar(); }}>{aviso && <p role="alert" className={`${styles.mensaje} ${styles.error} ${styles.errorVentana}`}>{aviso}</p>}<button type="button" data-enfoque className={styles.cerrarVentana} aria-label="Cerrar ventana" onClick={cerrar}>✕</button>{tipo === "carrito" ? <CarritoLateral /> : producto ? <Detalle producto={producto} cerrar={cerrar} key={producto.id} /> : null}</dialog></>;
}
