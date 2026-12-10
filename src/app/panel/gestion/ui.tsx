"use client";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { mensajeError, normalizar } from "@/lib/personal";
import type { Cambio } from "@/negocio/tipos";
import Dialogo from "../dialogo";
import base from "../centro.module.css";
import { fechaHora, textoEstado, tonoEstado } from "./textos";
import s from "./gestion.module.css";

export function Insignia({ estado, children }: { estado: string; children?: ReactNode }) {
  return <span className={s.insignia} data-tono={tonoEstado(estado)}>{children ?? textoEstado(estado)}</span>;
}

/** Botón común. Todas las pantallas usan los mismos tres estilos. */
export function Boton({ tipo = "secundario", ...props }: { tipo?: "principal" | "secundario" | "peligro" } & React.ComponentProps<"button">) {
  const clase = { principal: base.button, secundario: base.secondary, peligro: base.danger }[tipo];
  return <button type="button" {...props} className={clase} />;
}

export function Campo({ titulo, ayuda, ancho, children }: { titulo: string; ayuda?: string; ancho?: boolean; children: ReactNode }) {
  return <label data-ancho={ancho || undefined}>{titulo}{children}{ayuda && <small>{ayuda}</small>}</label>;
}

type PropsTexto = { titulo: string; nombre: string; valor?: string | number; ayuda?: string; ancho?: boolean } &
  Omit<React.ComponentProps<"input">, "name" | "defaultValue">;
export function Texto({ titulo, nombre, valor = "", ayuda, ancho, ...props }: PropsTexto) {
  return <Campo titulo={titulo} ayuda={ayuda} ancho={ancho}><input name={nombre} defaultValue={valor} maxLength={200} {...props} /></Campo>;
}

export function Numero({ decimales = false, ...props }: PropsTexto & { decimales?: boolean }) {
  return <Texto type="number" min={0} step={decimales ? "any" : 1} inputMode={decimales ? "decimal" : "numeric"} required {...props} />;
}

export function Area({ titulo, nombre, valor = "", ayuda, required }: { titulo: string; nombre: string; valor?: string; ayuda?: string; required?: boolean }) {
  return <Campo titulo={titulo} ayuda={ayuda} ancho><textarea name={nombre} defaultValue={valor} required={required} maxLength={500} /></Campo>;
}

export type Opcion = readonly [valor: string | number, texto: string];
export function Lista({ titulo, nombre, valor, opciones, ayuda, vacia, ...props }: {
  titulo: string; nombre: string; valor?: string | number; opciones: readonly Opcion[]; ayuda?: string; vacia?: string;
} & Omit<React.ComponentProps<"select">, "name" | "defaultValue">) {
  return (
    <Campo titulo={titulo} ayuda={ayuda}>
      <select name={nombre} defaultValue={valor} required {...props}>
        {vacia !== undefined && <option value="">{vacia}</option>}
        {opciones.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
      </select>
    </Campo>
  );
}
export const activoInactivo: Opcion[] = [["activo", "Activo"], ["inactivo", "Inactivo"]];

/** Lee los valores de un formulario sin repetir conversiones en cada pantalla. */
export class Valores {
  constructor(private datos: FormData) {}
  texto = (nombre: string) => String(this.datos.get(nombre) ?? "").trim();
  numero = (nombre: string) => (this.texto(nombre) === "" ? NaN : Number(this.texto(nombre)));
  marcado = (nombre: string) => this.datos.has(nombre);
  lista = (nombre: string) => this.datos.getAll(nombre).map(String);
  opcion = <T extends string>(nombre: string) => this.texto(nombre) as T;
}

type PropsFormulario = {
  boton: string;
  guardar: (valores: Valores) => Promise<unknown>;
  cancelar?: () => void;
  peligro?: boolean;
  bloqueado?: boolean;
  textoBloqueado?: string;
  children: ReactNode;
};
export function Formulario({ boton, guardar, cancelar, peligro, bloqueado = false, textoBloqueado, children }: PropsFormulario) {
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado || bloqueado) return;
    const valores = new Valores(new FormData(evento.currentTarget));
    setOcupado(true);
    setError("");
    try { await guardar(valores); } catch (e) { setError(mensajeError(e)); } finally { setOcupado(false); }
  }
  return (
    <form className={`${base.form} ${s.formulario}`} onSubmit={enviar}>
      <div className={s.campos}>{children}</div>
      {error && <p className={base.error} role="alert">{error}</p>}
      <footer>
        {cancelar && <Boton onClick={cancelar} disabled={ocupado}>Cancelar</Boton>}
        <Boton type="submit" tipo={peligro ? "peligro" : "principal"} disabled={ocupado || bloqueado}>
          {ocupado ? "Guardando…" : bloqueado ? (textoBloqueado ?? "Procesando…") : boton}
        </Boton>
      </footer>
    </form>
  );
}

/** Confirmación con consecuencias claras y, si hace falta, un motivo obligatorio. */
export function Confirmar({ titulo, detalle, boton, motivo, peligro, aceptar, cerrar }: {
  titulo: string; detalle: ReactNode; boton: string; motivo?: string; peligro?: boolean;
  aceptar: (motivo: string) => Promise<unknown>; cerrar: () => void;
}) {
  return (
    <Dialogo titulo={titulo} cerrar={cerrar}>
      <Formulario boton={boton} peligro={peligro} cancelar={cerrar} guardar={async v => { await aceptar(v.texto("motivo")); cerrar(); }}>
        <div className={s.consecuencia}>{detalle}</div>
        {motivo && <Area titulo={motivo} nombre="motivo" required />}
      </Formulario>
    </Dialogo>
  );
}

export type Columna<T> = { titulo: string; celda: (fila: T) => ReactNode; numero?: boolean };
const POR_PAGINA = 10;

/** Tabla con búsqueda, filtros, páginas y un mensaje claro cuando no hay datos. */
export function Tabla<T>({ filas, columnas, clave, buscar, placeholder = "Buscar", filtros, accion, vacio = "Todavía no hay registros." }: {
  filas: T[];
  columnas: Columna<T>[];
  clave: (fila: T) => string | number;
  buscar?: (fila: T) => string;
  placeholder?: string;
  filtros?: { titulo: string; opciones: readonly Opcion[]; cumple: (fila: T, valor: string) => boolean }[];
  accion?: ReactNode;
  vacio?: string;
}) {
  const [texto, setTexto] = useState("");
  const [elegidos, setElegidos] = useState<Record<string, string>>({});
  const [pagina, setPagina] = useState(1);
  const visibles = filas.filter(fila =>
    (!buscar || normalizar(buscar(fila)).includes(normalizar(texto.trim()))) &&
    (filtros ?? []).every(f => !elegidos[f.titulo] || f.cumple(fila, elegidos[f.titulo])));
  const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA));
  const actual = Math.min(pagina, paginas);
  const filtrando = !!texto || Object.values(elegidos).some(Boolean);

  return (
    <>
      {(buscar || filtros || accion) && (
        <div className={s.herramientas}>
          {buscar && <input type="search" aria-label={placeholder} placeholder={placeholder} value={texto} onChange={e => { setTexto(e.target.value); setPagina(1); }} />}
          {filtros?.map(f => (
            <select key={f.titulo} aria-label={f.titulo} value={elegidos[f.titulo] ?? ""} onChange={e => { setElegidos({ ...elegidos, [f.titulo]: e.target.value }); setPagina(1); }}>
              <option value="">{f.titulo}: todos</option>
              {f.opciones.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          ))}
          {filtrando && <Boton onClick={() => { setTexto(""); setElegidos({}); setPagina(1); }}>Limpiar</Boton>}
          {accion && <div className={s.accion}>{accion}</div>}
        </div>
      )}
      {visibles.length ? (
        <div className={`${base.table} ${s.tabla}`}>
          <table>
            <thead><tr>{columnas.map((c, i) => <th key={i} scope="col" data-numero={c.numero || undefined}>{c.titulo}</th>)}</tr></thead>
            <tbody>
              {visibles.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA).map(fila => (
                <tr key={clave(fila)}>
                  {columnas.map((c, i) => <td key={i} data-titulo={c.titulo} data-numero={c.numero || undefined}>{c.celda(fila)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={base.empty}>
          <strong>{filtrando ? "No hay coincidencias" : "Nada por aquí"}</strong>
          {filtrando ? "Prueba con otra búsqueda o limpia los filtros." : vacio}
        </div>
      )}
      {paginas > 1 && (
        <div className={s.paginas}>
          <span>{visibles.length} registros · página {actual} de {paginas}</span>
          <Boton disabled={actual === 1} onClick={() => setPagina(actual - 1)}>← Anterior</Boton>
          <Boton disabled={actual === paginas} onClick={() => setPagina(actual + 1)}>Siguiente →</Boton>
        </div>
      )}
    </>
  );
}

export function Pestanas({
  opciones, activa: activaControlada, cambiar, children,
}: {
  opciones: readonly string[];
  activa?: string;
  cambiar?: (opcion: string) => void;
  children: (activa: string) => ReactNode;
}) {
  const id = useId();
  const [activaInterna, setActivaInterna] = useState(opciones[0]);
  const activa = activaControlada && opciones.includes(activaControlada) ? activaControlada : activaInterna;
  const elegir = (opcion: string) => {
    setActivaInterna(opcion);
    cambiar?.(opcion);
  };
  return (
    <>
      <div className={s.pestanas} role="tablist">
        {opciones.map((opcion, i) => (
          <button
            key={opcion} type="button" role="tab" id={`${id}-${i}`} aria-controls={`${id}-panel`}
            aria-selected={opcion === activa} tabIndex={opcion === activa ? 0 : -1} onClick={() => elegir(opcion)}
            onKeyDown={e => {
              const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
              if (!paso) return;
              const siguiente = (i + paso + opciones.length) % opciones.length;
              elegir(opciones[siguiente]);
              document.getElementById(`${id}-${siguiente}`)?.focus();
            }}
          >{opcion}</button>
        ))}
      </div>
      <div className={s.panelPestana} role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${opciones.indexOf(activa)}`} key={activa}>{children(activa)}</div>
    </>
  );
}

export function Detalles({ datos }: { datos: readonly (readonly [titulo: string, valor: ReactNode])[] }) {
  return <dl className={s.detalles}>{datos.map(([titulo, valor]) => <div key={titulo}><dt>{titulo}</dt><dd>{valor || "—"}</dd></div>)}</dl>;
}

export function Historial({ cambios }: { cambios: Cambio[] }) {
  return (
    <ol className={s.historial}>
      {cambios.map((c, i) => (
        <li key={i}>
          <strong>{textoEstado(c.estado)}</strong>
          <span>{fechaHora(c.fecha)} · {c.responsable}</span>
          {c.nota && <p>{c.nota}</p>}
        </li>
      ))}
    </ol>
  );
}

export function Seccion({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) {
  return <section className={s.seccion}><div className={base.row}><h3>{titulo}</h3>{accion}</div>{children}</section>;
}

export type LineaEditable = { id: string; cantidad: string; costo: string };
/** Editor de insumos para recetas y compras. */
export function EditorLineas({ opciones, lineas, cambiar, conCosto }: {
  opciones: readonly Opcion[]; lineas: LineaEditable[]; cambiar: (lineas: LineaEditable[]) => void; conCosto?: boolean;
}) {
  const editar = (i: number, cambio: Partial<LineaEditable>) => cambiar(lineas.map((l, n) => (n === i ? { ...l, ...cambio } : l)));
  return (
    <div className={s.lineas}>
      {lineas.map((linea, i) => (
        <div key={i} data-costo={conCosto || undefined}>
          <Campo titulo="Insumo">
            <select required value={linea.id} onChange={e => editar(i, { id: e.target.value })}>
              <option value="">Elegir</option>
              {opciones.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
            </select>
          </Campo>
          <Campo titulo="Cantidad"><input required type="number" min={0} step="any" value={linea.cantidad} onChange={e => editar(i, { cantidad: e.target.value })} /></Campo>
          {conCosto && <Campo titulo="Costo unitario (Bs)"><input required type="number" min={0} step="any" value={linea.costo} onChange={e => editar(i, { costo: e.target.value })} /></Campo>}
          <Boton aria-label={`Quitar línea ${i + 1}`} onClick={() => cambiar(lineas.filter((_, n) => n !== i))}>Quitar</Boton>
        </div>
      ))}
      <Boton onClick={() => cambiar([...lineas, { id: "", cantidad: "", costo: "" }])}>+ Agregar insumo</Boton>
    </div>
  );
}
