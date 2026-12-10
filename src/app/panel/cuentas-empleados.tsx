"use client";
import Link from "./enlace-panel";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { mensajeError, normalizar, type Empleado, type Pagina, type Rol } from "@/lib/personal";
import { useApiPersonal } from "./acceso-api";
import Dialogo from "./dialogo";
import useConsulta from "./use-consulta";
import s from "./centro.module.css";

export default function CuentasEmpleados({ permisos, propioId, rutaAlta = "/panel?vista=empleados&alta=1" }: { permisos: string[]; propioId: number; rutaAlta?: string }) {
  const apiPersonal = useApiPersonal();
  const [roles, setRoles] = useState<Rol[]>([]);
  const [texto, setTexto] = useState("");
  const [consulta, setConsulta] = useState("");
  const [estado, setEstado] = useState("");
  const [rol, setRol] = useState("");
  const [pagina, setPagina] = useState(1);
  const [mensaje, setMensaje] = useState("");
  const [seleccion, setSeleccion] = useState<Empleado | null>(null);
  const [accion, setAccion] = useState<Empleado | null>(null);
  const { datos, cargando, error, recargar } = useConsulta<Pagina<Empleado>>(`empleados?${new URLSearchParams({ pagina: String(pagina), tamano: "10", texto: consulta, estado })}`, { items: [] });
  const cargar = recargar;
  useEffect(() => { if (permisos.includes("roles.leer")) apiPersonal<Rol[]>("roles").then(setRoles).catch(() => {}); }, [permisos, apiPersonal]);
  const rolesActivosDe = (e: Empleado): string[] =>
    e.roles?.length ? e.roles.filter(r => r.vigente !== false).map(r => r.nombre) : (e.rolesVigentes ?? []);
  const filas = datos.items.filter(e => !rol || rolesActivosDe(e).some(n => normalizar(n) === normalizar(rol)));
  const nombresRoles = [...new Set([...roles.map(r => r.nombre), ...datos.items.flatMap(rolesActivosDe)])];
  return <section className={s.surface}>
    <div className={s.row}><div><h2>Las personas detrás de Bajo Cero.</h2><p>Consulta las cuentas del equipo y administra su acceso.</p></div>{permisos.includes("empleados.crear") && <Link className={s.button} href={rutaAlta}>+ Registrar empleado</Link>}</div>
    {mensaje && <p role="status" className={s.success}>{mensaje}</p>}
    <form className={s.filters} onSubmit={e => { e.preventDefault(); setPagina(1); setConsulta(texto.trim()); }}><label>Buscar empleado<input type="search" placeholder="Nombre, CI o usuario" value={texto} onChange={e => setTexto(e.target.value)} /></label><label>Rol<select value={rol} onChange={e => setRol(e.target.value)}><option value="">Todos los roles</option>{nombresRoles.map(n => <option key={n}>{n}</option>)}</select></label><label>Estado<select value={estado} onChange={e => { setEstado(e.target.value); setPagina(1); }}><option value="">Todos los estados</option><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label><button className={s.button}>Buscar</button></form>
    <div className={s.row}><span className={s.badge}>{datos.paginacion?.total ?? datos.items.length} cuentas en la consulta</span><button className={s.secondary} disabled={cargando} onClick={recargar}>Actualizar</button><button className={s.secondary} onClick={() => { setTexto(""); setConsulta(""); setEstado(""); setRol(""); setPagina(1); }}>Limpiar filtros</button></div>
    {rol && <p className={s.notice}>El filtro de rol se aplica a los empleados de esta página. La búsqueda por nombre, CI o usuario consulta todo el directorio.</p>}
    {error && <div role="alert" className={s.error}>{error} <button className={s.secondary} onClick={cargar}>Reintentar</button></div>}
    {cargando ? <div className={s.loading} role="status">Consultando cuentas…</div> : !error && <><div className={s.table}><table><thead><tr><th>Empleado</th><th>Usuario</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{filas.map(e => <tr key={e.empleadoId}><td><strong>{e.nombres} {e.apellidos}</strong><small>CI {e.ci}</small></td><td>{e.nombreUsuario}</td><td>{rolesActivosDe(e).join(", ") || "Sin rol vigente"}</td><td><span className={s.badge} data-activo={e.estado === "activo"}>{e.estado}</span></td><td><div className={s.actions}><button className={s.secondary} onClick={() => setSeleccion(e)}>Ver cuenta</button>{permisos.includes("empleados.desactivar") && <button className={e.estado === "activo" ? s.danger : s.secondary} disabled={e.empleadoId === propioId} title={e.empleadoId === propioId ? "No puedes desactivar tu propia cuenta." : undefined} onClick={() => setAccion(e)}>{e.estado === "activo" ? "Desactivar" : "Reactivar"}</button>}</div></td></tr>)}</tbody></table></div>{!filas.length && <div className={s.empty}><strong>No hay coincidencias.</strong>Cambia los filtros para consultar otras cuentas.</div>}<div className={s.row}><p>Página {pagina} de {Math.max(1, datos.paginacion?.totalPaginas || 1)}</p><div className={s.actions}><button className={s.secondary} disabled={pagina <= 1} onClick={() => setPagina(p => p - 1)}>← Anterior</button><button className={s.secondary} disabled={pagina >= (datos.paginacion?.totalPaginas || 1)} onClick={() => setPagina(p => p + 1)}>Siguiente →</button></div></div></>}
    {accion && <CambiarEstado empleado={accion} cerrar={() => setAccion(null)} listo={mensaje => { setAccion(null); setMensaje(mensaje); recargar(); }} />}
    {seleccion && <DetalleEmpleado empleado={seleccion} permisos={permisos} cerrar={() => setSeleccion(null)} cambio={() => recargar()} />}
  </section>;
}

function CambiarEstado({ empleado, cerrar, listo }: { empleado: Empleado; cerrar: () => void; listo: (mensaje: string) => void }) {
  const apiPersonal = useApiPersonal();
  const desactivar = empleado.estado === "activo";
  const [motivo, setMotivo] = useState(""); const [error, setError] = useState(""); const [ocupado, setOcupado] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault(); setOcupado(true); setError("");
    try { await apiPersonal(`empleados/${empleado.empleadoId}/${desactivar ? "desactivar" : "reactivar"}`, { method: "POST", ...(desactivar && { body: JSON.stringify({ motivo: motivo.trim() || null }) }) }); listo(desactivar ? `La cuenta de ${empleado.nombres} fue desactivada. Su historial se conserva.` : `La cuenta de ${empleado.nombres} fue reactivada. Revisa sus roles vigentes antes del próximo acceso.`); }
    catch (e) { setError(mensajeError(e)); } finally { setOcupado(false); }
  }
  return <Dialogo titulo={desactivar ? "Desactivar cuenta" : "Reactivar cuenta"} cerrar={cerrar} ocupado={ocupado}><form className={s.form} onSubmit={enviar}><p><strong>{empleado.nombres} {empleado.apellidos}</strong> · {empleado.nombreUsuario}</p><p className={s.notice}>{desactivar ? "Este empleado perderá el acceso al sistema. Los registros de sus operaciones se conservarán." : "La cuenta volverá a estar activa. La reactivación no repone automáticamente los roles que hayan finalizado."}</p>{desactivar && <label>Motivo de la desactivación<textarea required maxLength={500} value={motivo} onChange={e => setMotivo(e.target.value)} disabled={ocupado} /></label>}{error && <p role="alert" className={s.error}>{error}</p>}<footer><button type="button" className={s.secondary} disabled={ocupado} onClick={cerrar}>Cancelar</button><button className={desactivar ? s.danger : s.button} disabled={ocupado}>{ocupado ? "Guardando…" : desactivar ? "Confirmar desactivación" : "Confirmar reactivación"}</button></footer></form></Dialogo>;
}

function DetalleEmpleado({ empleado, permisos, cerrar, cambio }: { empleado: Empleado; permisos: string[]; cerrar: () => void; cambio: () => void }) {
  const apiPersonal = useApiPersonal();
  const [dato, setDato] = useState<Empleado | null>(null); const [roles, setRoles] = useState<Rol[]>([]); const [error, setError] = useState(""); const [mensaje, setMensaje] = useState(""); const [ocupado, setOcupado] = useState(false); const [rol, setRol] = useState(""); const [fechaFin, setFechaFin] = useState(""); const [cerrando, setCerrando] = useState<number | null>(null);
  const cargar = useCallback(async () => { try { setDato(await apiPersonal<Empleado>(`empleados/${empleado.empleadoId}`)); } catch (e) { setError(mensajeError(e)); } }, [empleado.empleadoId, apiPersonal]);
  useEffect(() => {
    let activo = true;
    apiPersonal<Empleado>(`empleados/${empleado.empleadoId}`).then(d => { if (activo) setDato(d); }).catch(e => { if (activo) setError(mensajeError(e)); });
    if (permisos.includes("roles.leer")) apiPersonal<Rol[]>("roles").then(r => { if (activo) setRoles(r); }).catch(e => { if (activo) setError(mensajeError(e)); });
    return () => { activo = false; };
  }, [empleado.empleadoId, permisos, apiPersonal]);
  async function guardar(e: FormEvent) {
    e.preventDefault(); setOcupado(true); setError("");
    try { await apiPersonal(`empleados/${empleado.empleadoId}/roles`, { method: "POST", body: JSON.stringify({ rolId: Number(rol), fechaFin: fechaFin || null }) }); setRol(""); setFechaFin(""); setMensaje("Rol asignado con su vigencia."); await cargar(); cambio(); } catch (e) { setError(mensajeError(e)); } finally { setOcupado(false); }
  }
  async function cerrarVigencia() {
    if (cerrando === null) return; setOcupado(true); setError("");
    try { await apiPersonal(`empleados/${empleado.empleadoId}/roles/${cerrando}`, { method: "PUT", body: JSON.stringify({}) }); setCerrando(null); setMensaje("Vigencia finalizada. El historial se conserva."); await cargar(); cambio(); } catch (e) { setError(mensajeError(e)); } finally { setOcupado(false); }
  }
  return <Dialogo titulo={`${empleado.nombres} ${empleado.apellidos}`} cerrar={cerrar} ocupado={ocupado}>{error && <p role="alert" className={s.error}>{error}</p>}{mensaje && <p role="status" className={s.success}>{mensaje}</p>}{!dato ? !error && <div className={s.loading}>Consultando cuenta…</div> : <><div className={s.row}><span>{dato.nombreUsuario} · CI {dato.ci}</span><span className={s.badge} data-activo={dato.estado === "activo"}>{dato.estado}</span></div><h3>Roles e historial de vigencias</h3><div className={s.table}><table><thead><tr><th>Rol</th><th>Desde</th><th>Hasta</th><th>Vigencia</th><th /></tr></thead><tbody>{dato.roles?.map(r => <tr key={`${r.rolId}-${r.fechaInicio}`}><td>{r.nombre}</td><td>{r.fechaInicio?.slice(0, 10)}</td><td>{r.fechaFin?.slice(0, 10) || "Sin fin"}</td><td>{r.vigente ? "Vigente" : "Finalizada"}</td><td>{r.vigente && permisos.includes("roles.asignar") && dato.estado === "activo" && <button className={s.secondary} disabled={ocupado} onClick={() => setCerrando(r.rolId)}>Finalizar</button>}</td></tr>)}</tbody></table></div>{!dato.roles?.length && <p>Esta cuenta no tiene roles asignados.</p>}{cerrando !== null && <div className={s.notice}>El empleado perderá los permisos que recibe mediante este rol. ¿Finalizar su vigencia?<div className={s.actions}><button className={s.secondary} disabled={ocupado} onClick={() => setCerrando(null)}>Cancelar</button><button className={s.danger} disabled={ocupado} onClick={cerrarVigencia}>Confirmar finalización</button></div></div>}{permisos.includes("roles.asignar") && dato.estado === "activo" && <form className={s.form} onSubmit={guardar}><h3>Asignar un rol</h3><div className={s.formGrid}><label>Rol<select required value={rol} onChange={e => setRol(e.target.value)} disabled={ocupado}><option value="">Seleccionar rol</option>{roles.filter(r => r.estado === "activo" && !dato.roles?.some(v => v.rolId === r.rolId && v.vigente)).map(r => <option value={r.rolId} key={r.rolId}>{r.nombre}</option>)}</select></label><label>Fecha de fin (opcional)<input type="date" min={new Date().toLocaleDateString("en-CA")} value={fechaFin} onChange={e => setFechaFin(e.target.value)} disabled={ocupado} /></label></div><button className={s.button} disabled={ocupado || !rol}>{ocupado ? "Guardando…" : "Asignar rol"}</button></form>}</>}<footer><button className={s.secondary} disabled={ocupado} onClick={cerrar}>Cerrar</button></footer></Dialogo>;
}
