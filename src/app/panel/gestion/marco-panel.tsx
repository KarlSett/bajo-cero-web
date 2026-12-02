"use client";
import { useState, type ReactNode } from "react";
import { textoTienda, titulosTienda } from "../../tienda/fuentes";
import Marca from "../../tienda/marca";
import Tema from "../../ui/tema";
import base from "../centro.module.css";
import Icono from "../demo/icono";
import Link from "../enlace-panel";
import s from "./gestion.module.css";

export type Modulo = { id: string; titulo: string; permiso: string | string[]; detalle: string };
export type Grupo = { nombre: string; modulos: Modulo[] };

const tieneAccesoModulo = (permiso: string | string[], permisos: string[]) =>
  Array.isArray(permiso)
    ? permiso.length === 0 || permiso.some(p => permisos.includes(p))
    : permisos.includes(permiso);

export const gruposPermitidos = (grupos: Grupo[], permisos: string[]): Grupo[] =>
  grupos.map(g => ({ ...g, modulos: g.modulos.filter(m => tieneAccesoModulo(m.permiso, permisos)) })).filter(g => g.modulos.length);

type Props = {
  grupos: Grupo[];
  vista: string;
  enlace: (vista: string) => string;
  titulo: string;
  detalle: string;
  persona: string;
  rol: string;
  avisos?: Record<string, number>;
  cabecera?: ReactNode;
  pie: ReactNode;
  tienda?: string;
  children: ReactNode;
};

/** Estructura común del panel real y de la demostración. */
export default function MarcoPanel({ grupos, vista, enlace, titulo, detalle, persona, rol, avisos = {}, cabecera, pie, tienda = "/", children }: Props) {
  const [abierto, setAbierto] = useState(false);
  const grupoActual = grupos.find(g => g.modulos.some(m => m.id === vista))?.nombre;
  const opcion = (id: string, texto: string) => (
    <Link key={id} className={base.navLink} href={enlace(id)} aria-current={vista === id ? "page" : undefined} onClick={() => setAbierto(false)}>
      <Icono nombre={id} />{texto}{avisos[id] > 0 && <b className={s.contador}>{avisos[id]}</b>}
    </Link>
  );
  return (
    <div className={`${base.panel} ${s.gestion} ${textoTienda.variable} ${titulosTienda.variable}`}>
      <aside className={base.sidebar} data-abierto={abierto || undefined}>
        <div className={s.marcaPanel}>
          <Link href={enlace("inicio")} className={base.logo} aria-label="Bajo Cero, inicio del panel"><Marca tono="claro" /></Link>
          <button type="button" className={s.botonMenu} aria-expanded={abierto} aria-controls="menu-panel" onClick={() => setAbierto(!abierto)}>{abierto ? "Cerrar" : "Menú"}</button>
        </div>
        <nav id="menu-panel" aria-label="Menú del panel">
          {opcion("inicio", "Inicio")}
          {grupos.map(g => (
            <div key={g.nombre} className={s.grupoMenu} data-actual={g.nombre === grupoActual || undefined}>
              <small>{g.nombre}</small>
              {g.modulos.map(m => opcion(m.id, m.titulo))}
            </div>
          ))}
        </nav>
        <div className={base.perfil}>
          <span className={base.avatar} aria-hidden="true">{persona.slice(0, 2).toUpperCase()}</span>
          <div><strong>{persona}</strong><small>{rol}</small></div>
        </div>
        {pie}
      </aside>
      <main className={base.main}>
        <div className={base.topbar}>
          <span>{[grupoActual, titulo].filter(Boolean).join(" / ")}</span>
          <div><Link href={tienda}>Ver la tienda ↗</Link><Tema compacto /></div>
        </div>
        {cabecera}
        <header className={base.header}><div><h1>{titulo}</h1><p>{detalle}</p></div></header>
        <div key={vista} className={s.contenido}>{children}</div>
      </main>
    </div>
  );
}
