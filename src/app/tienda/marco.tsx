"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Sesion } from "@/lib/sesion";
import { useCarrito } from "./carrito";
import { salirDemo, useClienteDemo } from "./catalogo";
import Icono from "./icono";
import Tema from "../ui/tema";
import Marca from "./marca";
import { TiendaProvider, useTienda } from "./interacciones";
import PanelTienda from "./panel-tienda";
import { textoTienda, titulosTienda } from "./fuentes";
import styles from "./tienda.module.css";

let sesionEnMemoria: Sesion | null = null;

function ContenidoMarco({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const [abierto,setAbierto] = useState(false);
  const [sesion,setSesion] = useState<Sesion | null>(() => sesionEnMemoria);
  const clienteDemo = useClienteDemo();
  const { cantidad } = useCarrito();
  const { abrirCarrito, vista } = useTienda();
  const cabecera = useRef<HTMLElement>(null);
  const sentinela = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sentinela.current || !("IntersectionObserver" in window)) return;
    const observador = new IntersectionObserver(entradas => { if (cabecera.current) cabecera.current.dataset.compacta = String(!entradas[0]?.isIntersecting); });
    observador.observe(sentinela.current);
    return () => observador.disconnect();
  }, []);
  useEffect(() => {
    const control = new AbortController();
    fetch("/api/sesion?ligera=1",{signal:control.signal,cache:"no-store"}).then(r => r.json()).then(d => { sesionEnMemoria = d.sesion ?? null; setSesion(sesionEnMemoria); }).catch(() => {});
    return () => control.abort();
  },[ruta]);
  return <div className={`${styles.tienda} ${textoTienda.variable} ${titulosTienda.variable}`}>
    <a className={styles.saltarContenido} href="#contenido-principal">Ir al contenido</a>
    <div className={styles.aviso}><span>De Chuquisaca, para tu mesa.</span><a href="/catalogo-oficial/catalogo-bajo-cero.pdf" target="_blank" rel="noreferrer">Catálogo en PDF ↗</a></div>
    <div ref={sentinela} className={styles.sentinelaCabecera} aria-hidden="true" /><header ref={cabecera} className={styles.barra}><Link className={styles.marca} href="/" aria-label="Bajo Cero, inicio"><Marca /></Link><nav id="menu-tienda" className={styles.navegacion} data-abierto={abierto} aria-label="Tienda">{[["/","Inicio"],["/catalogo","Catálogo"],["/mayorista","Para tu negocio"],["/envios","Entregas"]].map(([href,titulo]) => <Link key={href} href={href} aria-current={ruta === href ? "page" : undefined} onClick={() => setAbierto(false)}>{titulo}</Link>)}</nav><div className={styles.acciones}><Tema compacto /><Link className={styles.acceso} href={clienteDemo ? "/demo/cuenta" : sesion ? sesion.tipo === "empleado" ? "/panel" : "/cuenta" : "/login"}><Icono nombre="persona" /><span>{clienteDemo ? "Mi cuenta" : sesion ? sesion.tipo === "empleado" ? "Mi panel" : "Mi cuenta" : "Iniciar sesión"}</span></Link><button type="button" className={styles.carritoBoton} aria-label={`Abrir carrito, ${cantidad} productos`} aria-haspopup="dialog" aria-expanded={vista?.tipo === "carrito"} onClick={() => { setAbierto(false); abrirCarrito(); }}><Icono nombre="carrito" /><span key={cantidad} className={styles.contador}>{cantidad}</span></button><button className={styles.menuBoton} type="button" aria-expanded={abierto} aria-controls="menu-tienda" aria-label="Abrir navegación" onClick={() => setAbierto(!abierto)}><Icono nombre="menu" /></button></div></header>
    {clienteDemo > 0 && <nav className={styles.modoDemo} aria-label="Mi cuenta"><Link href="/catalogo">Catálogo</Link><Link href="/demo/pedidos">Mis pedidos</Link><Link href="/demo/cuenta">Mi cuenta</Link><button type="button" onClick={salirDemo}>Cerrar sesión</button></nav>}
    {!clienteDemo && sesion?.tipo === "cliente" && <nav className={styles.accesosCliente} aria-label="Mi espacio de cliente"><span>Hola, {sesion.nombre.split(" ")[0]}.</span><Link href="/carrito">Carrito ({cantidad})</Link><Link href="/compras">Historial de compras</Link><Link href="/pedidos">Mis pedidos</Link><Link href="/cuenta">Mis datos</Link></nav>}
    <div id="contenido-principal" className={styles.contenidoTienda} tabIndex={-1}>{children}</div>
    <PanelTienda />
    <footer className={styles.footer}><div className={styles.footerSuperior}><div className={styles.footerIdentidad}><div className={styles.footerLogo}><Marca tono="claro" /></div><p>Agua de mesa y derivados.<br />Una empresa chuquisaqueña.</p><span>CHUQUISACA · BOLIVIA</span></div><div><h2>Catálogo</h2><Link href="/catalogo?categoria=Agua%20de%20mesa">Agua de mesa</Link><Link href="/catalogo?categoria=Agua%20saborizada">Agua saborizada</Link><Link href="/catalogo?categoria=Hielo">Hielo en cubitos</Link><Link href="/catalogo?categoria=Pulpas%20de%20fruta">Pulpas de fruta</Link></div><div><h2>Tu cuenta</h2><Link href="/login">Iniciar sesión</Link><Link href="/registro">Registrarme</Link><Link href="/pedidos">Mis pedidos</Link><Link href="/mayorista">Soy empresa</Link></div><div><h2>Catálogo de la empresa</h2><p>Fotografías, presentaciones<br />y precios de nuestros productos.</p><a className={styles.personal} href="/catalogo-oficial/catalogo-bajo-cero.pdf" target="_blank" rel="noreferrer">Abrir PDF <Icono nombre="flecha" /></a><Link href="/login?tipo=empleado" className={styles.accesoPersonal}>Acceso del personal ↗</Link></div></div><div className={styles.footerInferior}><span>© {new Date().getFullYear()} Bajo Cero.</span><span>Hecho aquí. Para tu día a día.</span></div></footer>
  </div>;
}

export default function MarcoTienda({ children }: { children: ReactNode }) {
  return <TiendaProvider><ContenidoMarco>{children}</ContenidoMarco></TiendaProvider>;
}
