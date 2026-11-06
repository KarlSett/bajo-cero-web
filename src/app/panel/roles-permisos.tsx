"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ErrorPersonal, mensajeError, normalizar, type Permiso, type Rol } from "@/lib/personal";
import { useApiPersonal } from "./acceso-api";
import Dialogo from "./dialogo";
import useConsulta from "./use-consulta";
import s from "./centro.module.css";

export default function RolesPermisos({ permisosUsuario }: { permisosUsuario: string[] }) {
  const consultaRoles = useConsulta<Rol[]>("roles", []);
  const consultaPermisos = useConsulta<Permiso[]>("permisos", []);
  const roles = consultaRoles.datos;
  const permisos = consultaPermisos.datos;
  const cargando = consultaRoles.cargando || consultaPermisos.cargando;
  const error = consultaRoles.error || consultaPermisos.error;
  const [mensaje, setMensaje] = useState("");
  const [buscar, setBuscar] = useState("");
  const [editor, setEditor] = useState<Rol | "nuevo" | null>(null);
  const cargar = () => { consultaRoles.recargar(); consultaPermisos.recargar(); };
  const filtrados = roles.filter(r => normalizar(`${r.nombre} ${r.descripcion}`).includes(normalizar(buscar)));
  return <section className={s.surface}>
    <div className={s.row}><div><h2>El acceso correcto, para cada persona.</h2><p>Organiza las responsabilidades del equipo con permisos específicos.</p></div>{permisosUsuario.includes("roles.crear") && <button className={s.button} disabled={cargando || !!error} onClick={() => { setMensaje(""); setEditor("nuevo"); }}>+ Crear rol</button>}</div>
    {mensaje && <p role="status" className={s.success}>{mensaje}</p>}
    {error && <div role="alert" className={s.error}>{error} <button className={s.secondary} onClick={cargar}>Reintentar</button></div>}
    <div className={s.filters}><label>Buscar rol<input type="search" value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Nombre o descripción" /></label><span className={s.badge}>{roles.length} roles registrados</span><button className={s.secondary} disabled={cargando} onClick={cargar}>Actualizar</button></div>
    {cargando ? <div className={s.loading} role="status">Consultando roles y permisos…</div> : !error && <div className={s.roleGrid}>{filtrados.map(rol => <article key={rol.rolId} className={s.role}><div className={s.row}><span className={s.badge} data-activo={rol.estado === "activo"}>{rol.estado}</span><span aria-hidden="true">↗</span></div><h3>{rol.nombre}</h3><p>{rol.descripcion || "Sin descripción."}</p><span className={s.badge}>{rol.cantidadPermisos ?? rol.permisos?.length ?? 0} permisos</span><footer><small>{rol.empleadosVigentes ?? 0} empleados vigentes</small><button className={s.secondary} onClick={() => { setMensaje(""); setEditor(rol); }}>{permisosUsuario.includes("roles.actualizar") && rol.nombre !== "administrador" ? "Configurar" : "Ver permisos"}</button></footer></article>)}</div>}
    {!cargando && !error && !filtrados.length && <div className={s.empty}><strong>No encontramos roles.</strong>Prueba otra búsqueda o crea el primer rol.</div>}
    {editor && <EditorRol rol={editor} permisos={permisos} editable={editor === "nuevo" || (permisosUsuario.includes("roles.actualizar") && editor.nombre !== "administrador")} cerrar={() => setEditor(null)} guardado={async texto => { setEditor(null); setMensaje(texto); await cargar(); }} />}
  </section>;
}

function EditorRol({ rol, permisos, editable, cerrar, guardado }: { rol: Rol | "nuevo"; permisos: Permiso[]; editable: boolean; cerrar: () => void; guardado: (mensaje: string) => Promise<void> }) {
  const apiPersonal = useApiPersonal();
  const nuevo = rol === "nuevo";
  const [nombre, setNombre] = useState(nuevo ? "" : rol.nombre);
  const [descripcion, setDescripcion] = useState(nuevo ? "" : rol.descripcion || "");
  const [estado, setEstado] = useState(nuevo ? "activo" : rol.estado);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [iniciales, setIniciales] = useState<string[]>([]);
  const [cargando, setCargando] = useState(!nuevo);
  const [cargado, setCargado] = useState(nuevo);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [campos, setCampos] = useState<Record<string, string[]>>({});
  const [busqueda, setBusqueda] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  useEffect(() => {
    if (rol === "nuevo") return;
    let activo = true;
    apiPersonal<Rol>(`roles/${rol.rolId}`).then(r => { if (activo) { setElegidos(r.permisos || []); setIniciales(r.permisos || []); setCargado(true); } }).catch(e => { if (activo) setError(`${mensajeError(e)} Cierra la ventana y vuelve a abrir el rol para reintentar.`); }).finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, [rol, apiPersonal]);
  function alternar(codigo: string) { setConfirmar(false); setElegidos(actual => actual.includes(codigo) ? actual.filter(p => p !== codigo) : [...actual, codigo]); }
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!cargado || !editable) return;
    const reduce = !nuevo && (estado === "inactivo" || iniciales.some(p => !elegidos.includes(p)));
    if (reduce && !confirmar) { setConfirmar(true); return; }
    setOcupado(true); setError(""); setCampos({});
    try {
      if (nuevo) await apiPersonal("roles", { method: "POST", body: JSON.stringify({ nombre: nombre.trim().toLowerCase(), descripcion: descripcion.trim(), permisos: elegidos }) });
      else {
        await apiPersonal(`roles/${rol.rolId}`, { method: "PUT", body: JSON.stringify({ nombre: nombre.trim().toLowerCase(), descripcion: descripcion.trim(), estado }) });
        try { await apiPersonal(`roles/${rol.rolId}/permisos`, { method: "PUT", body: JSON.stringify({ permisos: elegidos }) }); }
        catch (e) { throw new Error(`Los datos del rol se guardaron, pero los permisos no pudieron confirmarse. ${mensajeError(e)} Puedes volver a guardar este mismo rol.`); }
      }
      await guardado(nuevo ? "Rol creado con sus permisos." : "Configuración del rol actualizada.");
    } catch (e) { setError(mensajeError(e)); if (e instanceof ErrorPersonal) setCampos(e.campos); } finally { setOcupado(false); }
  }
  const grupos = Object.groupBy(permisos.filter(p => normalizar(`${p.codigo} ${p.descripcion}`).includes(normalizar(busqueda))), p => p.codigo.split(".")[0]);
  return <Dialogo titulo={nuevo ? "Crear un nuevo rol" : `Rol ${rol.nombre}`} cerrar={cerrar} ocupado={ocupado}>
    {cargando ? <div className={s.loading}>Cargando configuración…</div> : <form className={s.form} onSubmit={guardar}>
      {error && <div className={s.error} role="alert">{error}</div>}
      {!editable && <p className={s.notice}>Consulta de permisos. { !nuevo && rol.nombre === "administrador" ? "El rol administrador está protegido por el sistema." : "Tu cuenta tiene acceso de lectura." }</p>}
      <fieldset disabled={ocupado || !editable || !cargado} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className={s.formGrid}><label>Nombre del rol<input required minLength={3} maxLength={60} pattern="[a-z0-9._-]+" title="Usa minúsculas, números, puntos, guiones o guion bajo." value={nombre} onChange={e => setNombre(e.target.value.toLowerCase())} aria-invalid={!!campos.Nombre} />{campos.Nombre?.join(" ")}</label><label>Estado<select value={estado} onChange={e => { setEstado(e.target.value); setConfirmar(false); }} disabled={nuevo}><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label></div>
        <label style={{ marginTop: 16 }}>Descripción<textarea required maxLength={1000} value={descripcion} onChange={e => setDescripcion(e.target.value)} />{campos.Descripcion?.join(" ")}</label>
      </fieldset>
      <div className={s.row}><h3>Permisos asignados · {elegidos.length}</h3>{editable && <button type="button" className={s.secondary} disabled={ocupado} onClick={() => { setElegidos([]); setConfirmar(false); }}>Quitar todos</button>}</div>
      <label>Buscar permiso<input type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Por módulo o acción" /></label>
      {Object.entries(grupos).map(([grupo, lista]) => <fieldset className={s.permissionGroup} key={grupo} disabled={ocupado || !editable || !cargado}><legend>{grupo}</legend><div className={s.checks}>{lista?.map(p => <label key={p.codigo}><input type="checkbox" checked={elegidos.includes(p.codigo)} onChange={() => alternar(p.codigo)} /><span>{p.codigo}<small>{p.descripcion}</small></span></label>)}</div></fieldset>)}
      {!Object.keys(grupos).length && <p>No hay permisos que coincidan con la búsqueda.</p>}
      {confirmar && <p role="alert" className={s.notice}>Este cambio quitará acceso a acciones del panel para los empleados que tengan este rol. Pulsa «Confirmar cambios» para continuar.</p>}
      <footer><button type="button" className={s.secondary} onClick={cerrar} disabled={ocupado}>{editable ? "Cancelar" : "Cerrar"}</button>{editable && <button className={s.button} disabled={ocupado || !cargado}>{ocupado ? "Guardando…" : confirmar ? "Confirmar cambios" : nuevo ? "Crear rol" : "Guardar cambios"}</button>}</footer>
    </form>}
  </Dialogo>;
}
