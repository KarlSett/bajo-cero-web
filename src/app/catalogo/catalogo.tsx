"use client";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCatalogo } from "../tienda/catalogo";
import { categorias, moneda, type Producto } from "../tienda/datos";
import { useTienda } from "../tienda/interacciones";
import Icono from "../tienda/icono";
import s from "./catalogo.module.css";

/* ---------- Filtros ---------- */

const descripcion: Record<string, string> = {
  "Agua de mesa": "Botellones, recargas y botellas para cada momento.",
  "Agua saborizada": "Siete sabores en botellas de 600 ml.",
  Hielo: "Cubitos en bolsas de 1,2 y 1,5 kg.",
  "Pulpas de fruta": "Seis sabores congelados de 200 g.",
  "Equipos y dispensadores": "Bases y dispensadores para tu botellón.",
};
const foto: Record<string, string> = {
  Todos: "equipo-20l", "Agua de mesa": "botellon-20l", "Agua saborizada": "saborizada", Hielo: "hielo-15",
  "Pulpas de fruta": "pulpa-frutilla", "Equipos y dispensadores": "equipo-agua",
};
const precios = [["", "Cualquier precio"], ["bajo", "Hasta Bs 10"], ["medio", "Bs 10 a Bs 30"], ["alto", "Más de Bs 30"]] as const;
const formatos = [["", "Todas"], ["unidad", "Por unidad"], ["pack", "En pack"]] as const;
const envases = [["", "Todos"], ["retornable", "Retornable"], ["desechable", "No retornable"]] as const;
const ordenes = [["", "Recomendados"], ["menor", "Menor precio"], ["mayor", "Mayor precio"], ["nombre", "Nombre (A-Z)"]] as const;

type Filtros = { categoria: string; precio: string; formato: string; envase: string; disponibles: boolean };
const sinFiltros: Filtros = { categoria: "Todos", precio: "", formato: "", envase: "", disponibles: false };

const limpiar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const esPack = (p: Producto) => p.presentacion.startsWith("Pack");
const esRetornable = (p: Producto) => p.id.includes("botellon") || p.etiqueta === "RETORNABLE";
const enRango = (precio: number, rango: string) =>
  rango === "bajo" ? precio <= 10 : rango === "medio" ? precio > 10 && precio <= 30 : rango === "alto" ? precio > 30 : true;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/* ---------- Página ---------- */

export default function CatalogoPublico() {
  const params = useSearchParams();
  const categoriaInicial = params.get("categoria") || "Todos";
  const productoInicial = params.get("producto") || "";
  return (
    <CatalogoContenido
      key={`${categoriaInicial}-${productoInicial}`}
      categoriaInicial={categoriaInicial}
      productoInicial={productoInicial}
    />
  );
}

function CatalogoContenido({ categoriaInicial, productoInicial = "" }: { categoriaInicial: string; productoInicial?: string }) {
  const { productos, promociones, stock, demo, cargando, error, usandoRespaldo, recargar } = useCatalogo();
  const { abrirProducto } = useTienda();
  const categoriasDisponibles = demo || usandoRespaldo
    ? categorias
    : ["Todos", ...Array.from(new Set(productos.map(p => p.categoria).filter(Boolean)))];
  const seccionesDisponibles = categoriasDisponibles.filter(c => c !== "Todos");
  const entrada = categoriaInicial === "Agua purificada" ? "Agua de mesa" : categoriaInicial;
  const [filtros, setFiltros] = useState<Filtros>({ ...sinFiltros, categoria: categorias.includes(entrada) ? entrada : "Todos" });
  const categoriaActiva = categoriasDisponibles.includes(filtros.categoria) ? filtros.categoria : "Todos";
  const [consulta, setConsulta] = useState("");
  const [orden, setOrden] = useState("");
  const panel = useRef<HTMLDialogElement>(null);
  const solicitado = useRef(false);

  useEffect(() => {
    if (productoInicial && !solicitado.current) { solicitado.current = true; abrirProducto(productoInicial); }
  }, [productoInicial, abrirProducto]);

  // La categoría queda en la dirección para poder compartirla.
  function cambiar(cambio: Partial<Filtros>) {
    const nuevo = { ...filtros, ...cambio };
    setFiltros(nuevo);
    if ("categoria" in cambio) {
      const url = new URL(window.location.href);
      if (nuevo.categoria === "Todos") url.searchParams.delete("categoria"); else url.searchParams.set("categoria", nuevo.categoria);
      window.history.replaceState(null, "", url);
    }
  }
  const reiniciar = () => { cambiar(sinFiltros); setConsulta(""); };

  const texto = limpiar(consulta.trim());
  const cumple = (p: Producto, sinCategoria = false) =>
    (sinCategoria || categoriaActiva === "Todos" || p.categoria === categoriaActiva) &&
    (!texto || limpiar(`${p.nombre} ${p.presentacion} ${p.descripcion} ${p.categoria}`).includes(texto)) &&
    enRango(p.precio, filtros.precio) &&
    (!filtros.formato || (filtros.formato === "pack") === esPack(p)) &&
    (!filtros.envase || (filtros.envase === "retornable") === esRetornable(p)) &&
    (!filtros.disponibles || stock(p.id) !== 0);
  const ordenar = (lista: Producto[]) =>
    orden === "menor" ? [...lista].sort((a, b) => a.precio - b.precio)
    : orden === "mayor" ? [...lista].sort((a, b) => b.precio - a.precio)
    : orden === "nombre" ? [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
    : lista;
  const resultados = ordenar(productos.filter(p => cumple(p)));
  const cuenta = (categoria: string) => productos.filter(p => cumple(p, true) && (categoria === "Todos" || p.categoria === categoria)).length;

  const activos = [
    categoriaActiva !== "Todos" && { texto: categoriaActiva, quitar: () => cambiar({ categoria: "Todos" }) },
    filtros.precio && { texto: precios.find(x => x[0] === filtros.precio)![1], quitar: () => cambiar({ precio: "" }) },
    filtros.formato && { texto: formatos.find(x => x[0] === filtros.formato)![1], quitar: () => cambiar({ formato: "" }) },
    filtros.envase && { texto: envases.find(x => x[0] === filtros.envase)![1], quitar: () => cambiar({ envase: "" }) },
    filtros.disponibles && { texto: "Disponibles", quitar: () => cambiar({ disponibles: false }) },
    texto && { texto: `“${consulta.trim()}”`, quitar: () => setConsulta("") },
  ].filter(Boolean) as { texto: string; quitar: () => void }[];
  // Sin filtros se muestra por secciones; con cualquier filtro, una sola lista de resultados.
  const agrupado = activos.length === 0 && !orden;

  // El panel lateral y la hoja del celular usan grupos distintos para que sus opciones no se pisen.
  const opciones = (lugar: string, titulo: string, valor: string, lista: readonly (readonly [string, string])[], clave: keyof Filtros) => (
    <fieldset className={s.grupo}>
      <legend>{titulo}</legend>
      {lista.map(([id, nombre]) => (
        <label key={id} className={s.opcion}>
          <input type="radio" name={`${lugar}-${clave}`} checked={valor === id} onChange={() => cambiar({ [clave]: id })} />
          <span>{nombre}</span>
        </label>
      ))}
    </fieldset>
  );
  const contenidoFiltros = (lugar: string) => (
    <>
      <fieldset className={s.grupo}>
        <legend>Categoría</legend>
        {categoriasDisponibles.map(c => (
          <label key={c} className={s.opcion}>
            <input type="radio" name={`${lugar}-categoria`} checked={categoriaActiva === c} onChange={() => cambiar({ categoria: c })} />
            <span>{c === "Todos" ? "Todo el catálogo" : c}</span><small>{cuenta(c)}</small>
          </label>
        ))}
      </fieldset>
      {opciones(lugar, "Precio", filtros.precio, precios, "precio")}
      {opciones(lugar, "Presentación", filtros.formato, formatos, "formato")}
      {opciones(lugar, "Envase", filtros.envase, envases, "envase")}
      {(demo || !usandoRespaldo) && (
        <label className={`${s.opcion} ${s.casilla}`}>
          <input type="checkbox" checked={filtros.disponibles} onChange={e => cambiar({ disponibles: e.target.checked })} />
          <span>Solo con stock</span>
        </label>
      )}
    </>
  );

  return (
    <div className={s.catalogo}>
      <nav className={s.chips} aria-label="Categorías">
        {categoriasDisponibles.map(c => (
          <button key={c} type="button" aria-pressed={categoriaActiva === c} onClick={() => cambiar({ categoria: c })}>
            <span className={s.chipFoto}><Image src={`/catalogo-oficial/${foto[c] ?? "equipo-20l"}.webp`} alt="" fill sizes="40px" /></span>
            {c === "Todos" ? "Todo" : c}
          </button>
        ))}
      </nav>

      <div className={s.cuerpo}>
        <aside className={s.lateral} aria-label="Filtros">
          <div className={s.lateralCabecera}><h2>Filtrar</h2>{activos.length > 0 && <button type="button" onClick={reiniciar}>Limpiar</button>}</div>
          {contenidoFiltros("lateral")}
        </aside>

        <section className={s.contenido} aria-label="Productos">
          <div className={s.barra}>
            <label className={s.buscador}>
              <Icono nombre="buscar" />
              <input type="search" aria-label="Buscar productos" placeholder="Buscar agua, hielo, pulpas…" value={consulta} onChange={e => setConsulta(e.target.value)} />
            </label>
            <button type="button" className={s.botonFiltros} onClick={() => panel.current?.showModal()}>
              Filtros{activos.length > 0 && <span>{activos.length}</span>}
            </button>
            <select aria-label="Ordenar" value={orden} onChange={e => setOrden(e.target.value)}>
              {ordenes.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          </div>

          {promociones.length > 0 && (
            <div className={s.ofertas}>{promociones.map(p => <article key={p.id}><strong>{p.nombre}</strong><span>{p.descripcion}</span></article>)}</div>
          )}

          {activos.length > 0 && (
            <div className={s.activos} role="status">
              <span>{plural(resultados.length, "producto", "productos")}</span>
              {activos.map(a => <button key={a.texto} type="button" onClick={a.quitar} aria-label={`Quitar filtro ${a.texto}`}>{a.texto} <span aria-hidden="true">×</span></button>)}
              <button type="button" className={s.limpiar} onClick={reiniciar}>Limpiar todo</button>
            </div>
          )}

          {!demo && error && (
            <p className={s.nota} role="alert">{error} <button type="button" onClick={recargar}>Reintentar</button></p>
          )}
          {!demo && cargando && (
            <p className={s.nota} role="status">Consultando precios y stock en línea…</p>
          )}
          {resultados.length === 0 ? (
            <div className={s.vacio}>
              <Icono nombre="buscar" />
              <h2>No encontramos productos con esos filtros.</h2>
              <p>Prueba con otra búsqueda o quita algún filtro.</p>
              <button type="button" onClick={reiniciar}>Ver todo el catálogo</button>
            </div>
          ) : agrupado ? (
            seccionesDisponibles.map(c => {
              const lista = productos.filter(p => p.categoria === c);
              return (
                <section key={c} className={s.seccion} aria-labelledby={`sec-${c}`}>
                  <header>
                    <div><h2 id={`sec-${c}`}>{c}</h2><p>{descripcion[c] ?? "Productos disponibles en línea."}</p></div>
                    {lista.length > 4 && <button type="button" onClick={() => { cambiar({ categoria: c }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Ver los {lista.length}</button>}
                  </header>
                  <Grilla productos={lista.slice(0, 4)} />
                </section>
              );
            })
          ) : (
            <Grilla productos={resultados} />
          )}

          <p className={s.nota}>{usandoRespaldo ? "Las recargas no incluyen envase nuevo. Sabores y colores sujetos a disponibilidad." : "Precios y stock consultados en tiempo real desde Bajo Cero."}</p>
        </section>
      </div>

      <dialog ref={panel} className={s.hoja} aria-label="Filtros" onClick={e => { if (e.target === panel.current) panel.current.close(); }}>
        <div className={s.hojaCabecera}>
          <h2>Filtrar</h2>
          <button type="button" aria-label="Cerrar filtros" onClick={() => panel.current?.close()}>×</button>
        </div>
        <div className={s.hojaCuerpo}>{contenidoFiltros("hoja")}</div>
        <div className={s.hojaPie}>
          <button type="button" onClick={reiniciar}>Limpiar</button>
          <button type="button" className={s.principal} onClick={() => panel.current?.close()}>Ver {plural(resultados.length, "producto", "productos")}</button>
        </div>
      </dialog>
    </div>
  );
}

/* ---------- Tarjetas ---------- */

function Grilla({ productos }: { productos: Producto[] }) {
  return <div className={s.grilla}>{productos.map(p => <Tarjeta key={p.id} producto={p} />)}</div>;
}

function Tarjeta({ producto: p }: { producto: Producto }) {
  const { promociones, stock } = useCatalogo();
  const { abrirProducto, agregar, ultimoAgregado } = useTienda();
  const [cantidad, setCantidad] = useState(1);
  const disponible = stock(p.id);
  const maximo = disponible ?? 99;
  const oferta = promociones.some(x => x.productos.includes(p.id));
  const etiqueta = oferta ? "PROMOCIÓN" : p.etiqueta;
  return (
    <article className={s.tarjeta}>
      <button type="button" className={s.foto} data-categoria={p.categoria} onClick={() => abrirProducto(p.id)} aria-label={`Ver detalles de ${p.nombre}`}>
        <Image src={p.imagen} alt={`${p.nombre} — ${p.presentacion}`} fill unoptimized={p.imagen.startsWith("data:") || p.imagen.startsWith("http")} sizes="(max-width: 640px) 45vw, (max-width: 1100px) 30vw, 240px" quality={85} />
        {etiqueta && <span className={s.etiqueta} data-oferta={oferta || undefined}>{etiqueta}</span>}
      </button>
      <div className={s.datos}>
        <small>{p.presentacion}</small>
        <h3><button type="button" onClick={() => abrirProducto(p.id)}>{p.nombre}</button></h3>
        <p className={s.precio}>{moneda(p.precio)}<small>{esPack(p) ? "/ pack" : "/ unidad"}</small></p>
        {disponible !== null && <p className={s.stock} data-agotado={disponible === 0 || undefined}>{disponible === 0 ? "Sin stock por ahora" : `${disponible} disponibles`}</p>}
        <div className={s.acciones}>
          <div className={s.cantidad}>
            <button type="button" aria-label={`Restar ${p.nombre}`} disabled={cantidad <= 1} onClick={() => setCantidad(cantidad - 1)}>−</button>
            <span aria-label={`Cantidad de ${p.nombre}`}>{cantidad}</span>
            <button type="button" aria-label={`Sumar ${p.nombre}`} disabled={cantidad >= maximo} onClick={() => setCantidad(cantidad + 1)}>+</button>
          </div>
          <button type="button" className={s.agregar} disabled={disponible === 0} data-agregado={ultimoAgregado === p.id || undefined} onClick={() => agregar(p, cantidad)} aria-label={`Agregar ${p.nombre} al carrito`}>
            {ultimoAgregado === p.id ? "✓" : <Icono nombre="carrito" />}<span>{ultimoAgregado === p.id ? "Agregado" : "Agregar"}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
