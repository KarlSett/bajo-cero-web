"use client";
import { useState, type ReactNode } from "react";
import { productos as catalogoOficial } from "@/app/tienda/datos";
import { subirArchivo } from "@/lib/cliente";
import { mensajeError } from "@/lib/personal";
import { useApiPersonal } from "../acceso-api";
import Dialogo from "../dialogo";
import useConsulta from "../use-consulta";
import { Foto, esImagenValida } from "../gestion/imagen";
import { Area, Boton, Campo as Etiqueta, Formulario, Insignia, Lista, Numero, Tabla, Texto, type Columna, type Opcion, type Valores } from "../gestion/ui";
import base from "../centro.module.css";
import s from "../gestion/gestion.module.css";

const FOTOS_OFICIALES = [...new Set(catalogoOficial.map(p => p.imagen))];
const MAX_IMAGEN_BYTES = 5 * 1024 * 1024;

/** La API responde con una lista, con { items, paginacion } o con { entregas }. Se piden hasta 200 registros. */
type Respuesta<T> = T[] | { items?: T[]; entregas?: T[] };
export const conTamano = (ruta: string) => `${ruta}${ruta.includes("?") ? "&" : "?"}pagina=1&tamano=200`;
const filasDe = <T,>(datos: Respuesta<T>) => (Array.isArray(datos) ? datos : datos.items ?? datos.entregas ?? []);

/** Lee una lista de la API. `paginada` agrega pagina/tamano a la ruta. */
export function useLista<T>(ruta: string, paginada = true) {
  const consulta = useConsulta<Respuesta<T>>(paginada ? conTamano(ruta) : ruta, []);
  return { ...consulta, filas: filasDe(consulta.datos) };
}

/** Envía una operación a la API y devuelve su respuesta. */
export function useEnviar() {
  const api = useApiPersonal();
  return <T = unknown,>(metodo: "POST" | "PUT", ruta: string, cuerpo?: unknown) =>
    api<T>(ruta, { method: metodo, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
}

/** Opciones de una lista desplegable leídas de otra ruta (almacenes, productos…). */
export function useOpciones<T>(ruta: string, valor: (x: T) => number, texto: (x: T) => string, paginada = true): Opcion[] {
  return useLista<T>(ruta, paginada).filas.map(x => [valor(x), texto(x)] as const);
}

export function Estado({ cargando, error, recargar }: { cargando: boolean; error: string; recargar: () => void }) {
  if (cargando) return <div className={base.loading} role="status">Cargando…</div>;
  if (error) return <p className={base.error} role="alert">{error} <Boton onClick={recargar}>Volver a intentar</Boton></p>;
  return null;
}

/* ---------- Formularios armados desde una lista de campos ---------- */

export type CampoForm = {
  n: string; t: string; ayuda?: string; opcional?: boolean; solo?: "crear" | "editar";
  tipo?: "texto" | "numero" | "decimal" | "area" | "fecha" | "si" | "lista" | "combo" | "varios" | "lineas" | "imagen";
  categoriaImagen?: "productos" | "insumos" | "comprobantes" | "perfiles";
  opciones?: readonly Opcion[];
  sugerencias?: readonly string[];
};

const fechaCorta = (v: unknown) => (typeof v === "string" ? v.slice(0, 10) : "");
const OTRA_OPCION = "__otra__";

export function CampoCombo({
  titulo, nombre, valor = "", opciones, ayuda, required = true, placeholder = "Escribe el valor", ancho,
}: {
  titulo: string; nombre: string; valor?: string; opciones: readonly string[]; ayuda?: string; required?: boolean; placeholder?: string; ancho?: boolean;
}) {
  const lista = [...new Set(opciones.map(x => x.trim()).filter(Boolean))];
  const inicial = valor.trim();
  const estaEnLista = inicial === "" ? lista.length > 0 : lista.some(o => o.toLowerCase() === inicial.toLowerCase());
  const coincidencia = lista.find(o => o.toLowerCase() === inicial.toLowerCase());
  const [seleccion, setSeleccion] = useState<string>(inicial === "" ? (lista[0] ?? OTRA_OPCION) : estaEnLista ? (coincidencia ?? inicial) : OTRA_OPCION);
  const [personalizado, setPersonalizado] = useState<string>(estaEnLista ? "" : inicial);
  const esOtra = seleccion === OTRA_OPCION;
  const valorFinal = esOtra ? personalizado : seleccion;

  return (
    <div className={s.campoCombo} data-ancho={ancho || undefined}>
      <Etiqueta titulo={titulo} ayuda={ayuda}>
        <select
          value={seleccion}
          onChange={e => setSeleccion(e.target.value)}
          required={required && !esOtra}
        >
          {!required && <option value="">Sin especificar</option>}
          {lista.map(op => <option key={op} value={op}>{op}</option>)}
          <option value={OTRA_OPCION}>Otra… (escribir nueva)</option>
        </select>
      </Etiqueta>
      {esOtra && (
        <input
          type="text"
          aria-label={`Nueva ${titulo}`}
          value={personalizado}
          onChange={e => setPersonalizado(e.target.value)}
          placeholder={placeholder}
          maxLength={150}
          required={required}
        />
      )}
      <input type="hidden" name={nombre} value={valorFinal} />
    </div>
  );
}

export function CampoImagen({
  c, valorInicial, onSubiendo,
}: {
  c: CampoForm; valorInicial: string; onSubiendo: (activo: boolean) => void;
}) {
  const [url, setUrl] = useState(valorInicial);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const categoria = c.categoriaImagen ?? "productos";

  async function seleccionarArchivo(archivo: File) {
    const tipoOk = /^image\/(jpeg|png|webp)$/i.test(archivo.type) || /\.(jpe?g|png|webp)$/i.test(archivo.name);
    if (!tipoOk) {
      setError("Formato no compatible. Usa una imagen JPG, PNG o WebP.");
      setExito("");
      return;
    }
    if (archivo.size > MAX_IMAGEN_BYTES) {
      setError("La imagen supera el límite máximo de 5 MB.");
      setExito("");
      return;
    }
    setError("");
    setExito("");
    setSubiendo(true);
    onSubiendo(true);
    try {
      const res = await subirArchivo(archivo, categoria);
      if (!res?.url) throw new Error("El servidor no devolvió la URL de la imagen.");
      setUrl(res.url);
      setExito("Imagen subida al servidor. Guarda los cambios para aplicarla.");
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setSubiendo(false);
      onSubiendo(false);
    }
  }

  return (
    <div className={s.campoImagen}>
      <strong>{c.t}</strong>
      <div className={s.campoImagenControles}>
        <input
          type="file"
          aria-label={`Subir ${c.t}`}
          accept="image/jpeg,image/png,image/webp"
          disabled={subiendo}
          onChange={e => {
            const archivo = e.target.files?.[0];
            e.target.value = "";
            if (archivo) void seleccionarArchivo(archivo);
          }}
        />
        {url && (
          <Boton disabled={subiendo} onClick={() => { setUrl(""); setError(""); setExito(""); }}>
            Quitar imagen
          </Boton>
        )}
      </div>
      {subiendo && <small role="status" aria-live="polite">Subiendo imagen…</small>}
      {exito && <span role="status" className={s.campoImagenOk}>{exito}</span>}
      {error && <span role="alert" className={s.errorCampo}>{error}</span>}
      {esImagenValida(url) && (
        <div className={s.campoImagenVista}>
          <Foto src={url} alt={`Vista previa de ${c.t}`} lado={84} />
          <div>
            <strong>Vista previa</strong>
            <small>{url}</small>
            <a href={url} target="_blank" rel="noreferrer">Abrir imagen ↗</a>
          </div>
        </div>
      )}
      <label>
        URL de la imagen
        <input
          type="text"
          name={c.n}
          value={url}
          onChange={e => { setUrl(e.target.value); setExito(""); }}
          placeholder="https://... o sube un archivo arriba"
          maxLength={1000}
          required={!c.opcional}
        />
      </label>
      {categoria === "productos" && (
        <details className={s.campoImagenDetalles}>
          <summary>O elegir una foto del catálogo oficial</summary>
          <fieldset className={s.fotos}>
            <legend>Catálogo oficial</legend>
            {FOTOS_OFICIALES.map(src => (
              <button
                key={src}
                type="button"
                aria-label={`Usar la foto ${src.split("/").pop()?.replace(".webp", "")}`}
                aria-pressed={url === src}
                onClick={() => { setUrl(src); setError(""); setExito("Foto del catálogo seleccionada."); }}
              >
                <Foto src={src} lado={56} />
              </button>
            ))}
          </fieldset>
        </details>
      )}
      {c.ayuda && <small>{c.ayuda}</small>}
    </div>
  );
}

function Control({
  c, actual, onSubiendo,
}: {
  c: CampoForm; actual?: Record<string, unknown>; onSubiendo: (activo: boolean) => void;
}) {
  const v = actual?.[c.n];
  const req = !c.opcional;
  switch (c.tipo) {
    case "imagen": return <CampoImagen c={c} valorInicial={String(v ?? "")} onSubiendo={onSubiendo} />;
    case "numero": return <Numero titulo={c.t} nombre={c.n} valor={v as number ?? ""} ayuda={c.ayuda} required={req} />;
    case "decimal": return <Numero titulo={c.t} nombre={c.n} valor={v as number ?? ""} ayuda={c.ayuda} required={req} decimales />;
    case "area": return <Area titulo={c.t} nombre={c.n} valor={String(v ?? "")} ayuda={c.ayuda} required={req} />;
    case "fecha": return <Texto type="date" titulo={c.t} nombre={c.n} valor={fechaCorta(v)} ayuda={c.ayuda} required={req} />;
    case "lineas": return <Texto titulo={c.t} nombre={c.n} valor={Array.isArray(v) ? v.join(", ") : ""} ayuda={c.ayuda ?? "Separa los valores con comas."} required={req} ancho />;
    case "lista": return <Lista titulo={c.t} nombre={c.n} valor={v as string ?? ""} opciones={c.opciones ?? []} ayuda={c.ayuda} vacia={req ? undefined : "Ninguno"} />;
    case "combo": return <CampoCombo titulo={c.t} nombre={c.n} valor={String(v ?? "")} opciones={c.sugerencias ?? (c.opciones ?? []).map(o => String(o[0]))} ayuda={c.ayuda} required={req} />;
    case "si": return (
      <label className={s.campoCheck}>
        <input type="checkbox" name={c.n} defaultChecked={Boolean(v)} />
        <span>{c.t}{c.ayuda && <small style={{ display: "block" }}>{c.ayuda}</small>}</span>
      </label>
    );
    case "varios": {
      const elegidos = new Set((Array.isArray(v) ? v : []).map(Number));
      return (
        <Etiqueta titulo={c.t} ayuda={c.ayuda} ancho>
          <span style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px" }}>
            {(c.opciones ?? []).map(([id, texto]) => <label key={id} style={{ fontWeight: 400 }}><input type="checkbox" name={c.n} value={id} defaultChecked={elegidos.has(Number(id))} /> {texto}</label>)}
          </span>
        </Etiqueta>
      );
    }
    default: return <Texto titulo={c.t} nombre={c.n} valor={String(v ?? "")} ayuda={c.ayuda} required={req} />;
  }
}

/** Convierte el formulario al cuerpo JSON que espera la API. */
export function cuerpoDe(campos: CampoForm[], v: Valores, modo: "crear" | "editar") {
  const cuerpo: Record<string, unknown> = {};
  for (const c of campos) {
    if (c.solo && c.solo !== modo) continue;
    const texto = v.texto(c.n);
    cuerpo[c.n] =
      c.tipo === "numero" || c.tipo === "decimal" ? (texto === "" ? null : Number(texto)) :
      c.tipo === "si" ? v.marcado(c.n) :
      c.tipo === "varios" ? v.lista(c.n).map(Number) :
      c.tipo === "lineas" ? texto.split(",").map(x => x.trim()).filter(Boolean) :
      c.tipo === "lista" && texto !== "" && !Number.isNaN(Number(texto)) && typeof c.opciones?.[0]?.[0] === "number" ? Number(texto) :
      texto === "" ? null : texto;
  }
  return cuerpo;
}

export function FormularioApi({ campos, actual, modo, boton, guardar, cancelar }: {
  campos: CampoForm[]; actual?: Record<string, unknown>; modo: "crear" | "editar"; boton: string;
  guardar: (cuerpo: Record<string, unknown>) => Promise<unknown>; cancelar: () => void;
}) {
  const [subidasActivas, setSubidasActivas] = useState(0);
  const cambiarSubida = (activo: boolean) => setSubidasActivas(n => Math.max(0, n + (activo ? 1 : -1)));
  return (
    <Formulario
      boton={boton}
      cancelar={cancelar}
      bloqueado={subidasActivas > 0}
      textoBloqueado="Subiendo imagen…"
      guardar={v => guardar(cuerpoDe(campos, v, modo))}
    >
      {campos.filter(c => !c.solo || c.solo === modo).map(c => <Control key={c.n} c={c} actual={actual} onSubiendo={cambiarSubida} />)}
    </Formulario>
  );
}

/* ---------- Módulo de mantenimiento: lista + crear + editar ---------- */

export type ConfigCrud<T> = {
  ruta: string; id: (x: T) => number; nombre: (x: T) => string; singular: string;
  columnas: Columna<T>[]; campos: CampoForm[]; buscar?: (x: T) => string;
  paginada?: boolean; crear?: string; editar?: string; vacio?: string;
  /** Se lee el detalle antes de editar, porque la lista trae menos campos. */
  detalle?: boolean;
  extra?: (fila: T, recargar: () => void) => ReactNode;
};

export function ModuloCrud<T>({ config, permisos }: { config: ConfigCrud<T>; permisos: string[] }) {
  const { filas, cargando, error, recargar } = useLista<T>(config.ruta, config.paginada ?? true);
  const enviar = useEnviar();
  const api = useApiPersonal();
  const [dialogo, setDialogo] = useState<null | { modo: "crear" } | { modo: "editar"; fila: T; actual: Record<string, unknown> }>(null);
  const [aviso, setAviso] = useState("");
  const [abriendo, setAbriendo] = useState<number | null>(null);
  const puedeCrear = !config.crear || permisos.includes(config.crear);
  const puedeEditar = !config.editar || permisos.includes(config.editar);

  async function abrirEdicion(fila: T) {
    setAviso(""); setAbriendo(config.id(fila));
    try {
      const actual = config.detalle ? await api<Record<string, unknown>>(`${config.ruta.split("?")[0]}/${config.id(fila)}`) : fila as Record<string, unknown>;
      setDialogo({ modo: "editar", fila, actual });
    } catch (e) { setAviso(mensajeError(e)); } finally { setAbriendo(null); }
  }
  const columnas: Columna<T>[] = puedeEditar
    ? [...config.columnas, { titulo: "", celda: f => <span style={{ display: "flex", gap: 6, justifyContent: "end" }}>{config.extra?.(f, recargar)}<Boton disabled={abriendo !== null} onClick={() => abrirEdicion(f)}>{abriendo === config.id(f) ? "Abriendo…" : "Editar"}</Boton></span> }]
    : config.extra ? [...config.columnas, { titulo: "", celda: f => config.extra!(f, recargar) }] : config.columnas;

  return (
    <section className={base.surface}>
      <Estado cargando={cargando} error={error} recargar={recargar} />
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      {!cargando && !error && (
        <Tabla filas={filas} columnas={columnas} clave={config.id} buscar={config.buscar ?? config.nombre}
          placeholder={`Buscar ${config.singular}`} vacio={config.vacio}
          accion={puedeCrear && <Boton tipo="principal" onClick={() => setDialogo({ modo: "crear" })}>Agregar {config.singular}</Boton>} />
      )}
      {dialogo && (
        <Dialogo titulo={dialogo.modo === "crear" ? `Agregar ${config.singular}` : `Editar ${config.nombre(dialogo.fila)}`} cerrar={() => setDialogo(null)}>
          <FormularioApi campos={config.campos} modo={dialogo.modo} actual={dialogo.modo === "editar" ? dialogo.actual : undefined}
            boton={dialogo.modo === "crear" ? "Agregar" : "Guardar cambios"} cancelar={() => setDialogo(null)}
            guardar={async cuerpo => {
              if (dialogo.modo === "crear") await enviar("POST", config.ruta.split("?")[0], cuerpo);
              else await enviar("PUT", `${config.ruta.split("?")[0]}/${config.id(dialogo.fila)}`, cuerpo);
              setAviso(dialogo.modo === "crear" ? `Se agregó ${config.singular}.` : "Cambios guardados.");
              setDialogo(null); recargar();
            }} />
        </Dialogo>
      )}
    </section>
  );
}

/** Lista de solo lectura. */
export function ModuloLista<T>({ ruta, columnas, clave, buscar, paginada = true, vacio, accion }: {
  ruta: string; columnas: Columna<T>[]; clave: (x: T) => string | number; buscar?: (x: T) => string; paginada?: boolean; vacio?: string; accion?: ReactNode;
}) {
  const { filas, cargando, error, recargar } = useLista<T>(ruta, paginada);
  return (
    <>
      <Estado cargando={cargando} error={error} recargar={recargar} />
      {!cargando && !error && <Tabla filas={filas} columnas={columnas} clave={clave} buscar={buscar} vacio={vacio} accion={accion} />}
    </>
  );
}

export const estado = (valor: string) => <Insignia estado={valor} />;
