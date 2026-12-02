"use client";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCatalogo } from "../tienda/catalogo";
import { categorias,moneda } from "../tienda/datos";
import { useTienda } from "../tienda/interacciones";
import Foto from "../tienda/foto-producto";
import Icono from "../tienda/icono";
import styles from "../tienda/tienda.module.css";

const fotosCategoria: Record<string,string> = { Todos:"equipo-20l", "Agua de mesa":"botellon-20l", "Agua saborizada":"saborizada", Hielo:"hielo-15", "Pulpas de fruta":"pulpa-frutilla", "Equipos y dispensadores":"equipo-agua" };

export default function CatalogoPublico({ categoriaInicial,productoInicial="" }: { categoriaInicial:string; productoInicial?:string }) {
  const { productos,promociones,stock,demo } = useCatalogo();
  const [soloDisponibles,setSoloDisponibles] = useState(false);
  const entrada = categoriaInicial === "Agua purificada" ? "Agua de mesa" : categoriaInicial;
  const [categoria,setCategoria] = useState(categorias.includes(entrada) ? entrada : "Todos");
  const [consulta,setConsulta] = useState(""); const [orden,setOrden] = useState("");
  const [cantidades,setCantidades] = useState<Record<string,number>>({});
  const { abrirProducto,agregar,ultimoAgregado } = useTienda();
  const solicitado = useRef(false);
  useEffect(()=>{if(productoInicial && !solicitado.current){solicitado.current=true;abrirProducto(productoInicial);}},[productoInicial,abrirProducto]);
  const filtrados = useMemo(()=>{
    const limpiar=(t:string)=>t.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
    const lista=productos.filter(p=>(categoria==="Todos"||p.categoria===categoria)&&limpiar(`${p.nombre} ${p.presentacion} ${p.descripcion}`).includes(limpiar(consulta.trim()))&&(!soloDisponibles||stock(p.id)!==0));
    return orden ? lista.sort((a,b)=>orden==="menor"?a.precio-b.precio:b.precio-a.precio) : lista;
  },[categoria,consulta,orden,productos,soloDisponibles,stock]);
  const maximo = (id:string) => stock(id) ?? 999;
  const enOferta = (id:string) => promociones.some(p=>p.productos.includes(id));
  return <div className={styles.catalogoNuevo}>
    <nav className={styles.categoriasFoto} aria-label="Categorías">{categorias.map(c=><button key={c} type="button" aria-pressed={c===categoria} onClick={()=>setCategoria(c)}><span className={styles.categoriaImagen}><Image src={`/catalogo-oficial/${fotosCategoria[c]}.webp`} alt="" fill sizes="120px" quality={90} /></span><strong>{c==="Todos"?"Todo el catálogo":c}</strong><small>{c==="Todos"?productos.length:productos.filter(p=>p.categoria===c).length} productos</small></button>)}</nav>
    <section className={styles.catalogoContenido} aria-label="Listado de productos"><div className={styles.filtros}><label className={styles.buscador}><Icono nombre="buscar" /><input aria-label="Buscar productos" placeholder="Buscar agua, hielo, pulpas…" value={consulta} onChange={e=>setConsulta(e.target.value)} /></label><select aria-label="Ordenar productos" value={orden} onChange={e=>setOrden(e.target.value)}><option value="">Orden del catálogo</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option></select>{demo&&<label className={styles.filtroStock}><input type="checkbox" checked={soloDisponibles} onChange={e=>setSoloDisponibles(e.target.checked)} />Solo disponibles</label>}</div>{promociones.length>0&&<div className={styles.ofertas}>{promociones.map(p=><article key={p.id}><strong>{p.nombre}</strong><span>{p.descripcion}</span></article>)}</div>}<div className={styles.resultadosCatalogo} role="status"><span>{categoria==="Todos"?"Todos los productos":categoria}</span><span>{filtrados.length} presentaciones</span></div>
      {filtrados.length ? <div className={`${styles.grillaProductos} ${styles.cambioCategoria}`} key={`${categoria}-${orden}`}>{filtrados.map((p,i)=><article className={styles.producto} id={`producto-${p.id}`} key={p.id} style={{animationDelay:`${Math.min(i,5)*22}ms`}}><button type="button" className={styles.productoFotoBoton} aria-haspopup="dialog" aria-label={`Ver detalles de ${p.nombre}`} onClick={()=>abrirProducto(p.id)}><Foto producto={p} />{(enOferta(p.id)||p.etiqueta)&&<span className={styles.productoEtiqueta} data-oferta={enOferta(p.id)||undefined}>{enOferta(p.id)?"PROMOCIÓN":p.etiqueta}</span>}<span className={styles.verDetalle}>Vista rápida ↗</span></button><div className={styles.productoDatos}><small>{p.presentacion}</small><h2><button type="button" className={styles.nombreProductoBoton} onClick={()=>abrirProducto(p.id)}>{p.nombre}</button></h2><p className={styles.precio}>{moneda(p.precio)}<small>{p.presentacion.startsWith("Pack")?"/ pack":"/ unidad"}</small></p>{demo&&<p className={styles.stock} data-agotado={stock(p.id)===0||undefined}>{stock(p.id)===0?"Sin stock por ahora":`${stock(p.id)} disponibles`}</p>}<div className={styles.productoAcciones}><div className={styles.cantidad}><button type="button" aria-label={`Restar ${p.nombre}`} disabled={(cantidades[p.id]||1)<=1} onClick={()=>setCantidades({...cantidades,[p.id]:Math.max(1,(cantidades[p.id]||1)-1)})}>−</button><span aria-label={`Cantidad de ${p.nombre}`}>{cantidades[p.id]||1}</span><button type="button" aria-label={`Sumar ${p.nombre}`} disabled={(cantidades[p.id]||1)>=maximo(p.id)} onClick={()=>setCantidades({...cantidades,[p.id]:Math.min(maximo(p.id),(cantidades[p.id]||1)+1)})}>+</button></div><button className={styles.agregar} type="button" disabled={stock(p.id)===0} data-agregado={ultimoAgregado===p.id||undefined} onClick={()=>agregar(p,cantidades[p.id]||1)}>{ultimoAgregado===p.id?"Agregado ✓":<>Agregar <Icono nombre="carrito" /></>}</button></div></div></article>)}</div> : <div className={styles.sinResultados}><Icono nombre="buscar" /><h2>No encontramos ese producto.</h2><p>Prueba con otro nombre o categoría.</p><button className={styles.botonSecundario} onClick={()=>{setConsulta("");setCategoria("Todos");setSoloDisponibles(false);}}>Ver todos los productos</button></div>}
      <p className={styles.nota}>Fotografías y precios del catálogo oficial de Bajo Cero. La vigencia de los precios, los sabores, los colores y la disponibilidad se confirman antes del pedido. Las recargas no incluyen envase nuevo.</p>
    </section>
  </div>;
}
