import { redirect } from "next/navigation";
import Link from "next/link";
import { consultarApi, leerSesion } from "@/lib/sesion";
import Marca from "../tienda/marca";
import { textoTienda, titulosTienda } from "../tienda/fuentes";
import Salir from "../tienda/salir";
import Tema from "../ui/tema";
import Icono from "./demo/icono";
import AltaEmpleado from "./alta-empleado";
import CuentasEmpleados from "./cuentas-empleados";
import RolesPermisos from "./roles-permisos";
import Directorio from "./directorio";
import s from "./centro.module.css";

const modulos = [
  { id: "clientes", titulo: "Clientes", permiso: "clientes.leer", detalle: "Los clientes que confían en nosotros." },
  { id: "historial", titulo: "Historial", permiso: "clientes.historial.leer", detalle: "Compras y pedidos de cada cliente." },
  { id: "empleados", titulo: "Empleados", permiso: "empleados.leer", detalle: "Personas, cuentas y acceso al sistema." },
  { id: "roles", titulo: "Roles y permisos", permiso: "roles.leer", detalle: "Cada responsabilidad, con su acceso." },
];
export default async function Panel({ searchParams }: { searchParams: Promise<{ vista?: string; alta?: string }> }) {
  const sesion = await leerSesion();
  if (!sesion) redirect("/login?tipo=empleado");
  if (sesion.tipo !== "empleado") redirect("/");
  let errorSesion = "";
  try {
    const contexto = await consultarApi("/api/auth/contexto", sesion);
    if (Array.isArray(contexto.permisos)) sesion.permisos = contexto.permisos.map((p: string | { codigo: string }) => typeof p === "string" ? p : p.codigo);
    if (Array.isArray(contexto.roles)) sesion.roles = contexto.roles.map((r: string | { nombre: string }) => typeof r === "string" ? r : r.nombre);
  } catch (e) {
    if (e && typeof e === "object" && "estado" in e && (e.estado === 401 || e.estado === 403)) redirect("/login?tipo=empleado&sesion=expirada");
    errorSesion = "No se pudo actualizar el acceso desde Render. Vuelve a cargar el panel para consultar los permisos vigentes.";
  }
  const { vista, alta } = await searchParams;
  const visibles = errorSesion ? [] : modulos.filter(m => sesion.permisos.includes(m.permiso));
  const seccion = visibles.find(m => m.id === vista);
  const inicio = !vista || vista === "inicio";
  const mostrarAlta = seccion?.id === "empleados" && alta === "1" && sesion.permisos.includes("empleados.crear");
  let roles: { id: number; nombre: string }[] = []; let errorRoles = "";
  if (mostrarAlta) { try { const datos = await consultarApi("/api/roles", sesion); roles = (Array.isArray(datos) ? datos : datos.items || []).filter((r: { estado: string }) => r.estado === "activo").map((r: { rolId: number; nombre: string }) => ({ id: r.rolId, nombre: r.nombre })); } catch { errorRoles = "No se pudieron consultar los roles. Actualiza la página para intentar otra vez."; } }
  return <div className={`${s.panel} ${textoTienda.variable} ${titulosTienda.variable}`}>
    <aside className={s.sidebar}><Link href="/panel" className={s.logo} aria-label="Bajo Cero, inicio del panel"><Marca tono="claro" /></Link><small>ESPACIO DEL EQUIPO</small><nav aria-label="Menú del personal"><Link className={s.navLink} href="/panel" aria-current={inicio ? "page" : undefined}><Icono nombre="inicio" /> Inicio <span>↗</span></Link>{visibles.map(m => <Link className={s.navLink} key={m.id} href={`/panel?vista=${m.id}`} aria-current={vista === m.id ? "page" : undefined}><Icono nombre={m.id} />{m.titulo}<span>↗</span></Link>)}<Link className={s.navLink} href="/catalogo"><Icono nombre="catalogo" />Catálogo público<span>↗</span></Link></nav><div className={s.perfil}><span className={s.avatar}>{sesion.nombre.slice(0,2).toUpperCase()}</span><div><strong>{sesion.nombre}</strong><small>{sesion.roles.join(" · ") || "Personal"}</small></div></div><Salir /></aside>
    <main className={s.main}><div className={s.topbar}><span>BAJO CERO / {inicio ? "Inicio" : seccion?.titulo || "Acceso"}</span><div><Link href="/">Ver la tienda ↗</Link><Tema compacto /></div></div><header className={s.header}><div><p className={s.etiqueta}>GESTIÓN QUE FLUYE</p><h1>{inicio ? `Hola, ${sesion.nombre.split(" ")[0]}.` : mostrarAlta ? "Un nuevo integrante." : seccion?.titulo || "Vista sin acceso"}</h1><p>{inicio ? "Todo empieza con un buen equipo. Este es tu espacio para organizarlo." : seccion?.detalle || "Esta sección no está habilitada para tu cuenta."}</p></div><span className={s.badge}>{sesion.roles.join(" · ") || "Personal"}</span></header>
    {errorSesion && <p role="alert" className={s.error}>{errorSesion} <Link href="/panel">Volver a intentar</Link></p>}
    {inicio ? <><section className={s.hero}><p className={s.etiqueta}>DE CHUQUISACA, PARA TU MESA.</p><h2>Cuidamos el agua.<br />Y a quienes la hacen llegar.</h2><p>Accede a las herramientas disponibles para tu cuenta. Un equipo organizado, una mejor experiencia para nuestros clientes.</p></section><div className={s.cards}>{visibles.map(m => <Link className={s.card} href={`/panel?vista=${m.id}`} key={m.id}><span><Icono nombre={m.id} /><span>↗</span></span><h3>{m.titulo}</h3><p>{m.detalle}</p></Link>)}</div><section className={s.surface}><div className={s.row}><div><p className={s.etiqueta}>TU CUENTA</p><h2>Tu lugar en el equipo.</h2></div><span className={s.badge} data-activo={true}>Sesión iniciada</span></div><p>{sesion.nombre} · {sesion.usuario}</p><p>{sesion.roles.join(" · ") || "Sin roles vigentes"}</p><details><summary>Consultar mis permisos ({sesion.permisos.length})</summary><div className={s.actions}>{sesion.permisos.map(p => <p className={s.badge} key={p}>{p}</p>)}</div></details></section></> : seccion ? seccion.id === "empleados" ? mostrarAlta ? <section className={s.surface}><Link href="/panel?vista=empleados" className={s.secondary}>← Volver a empleados</Link><h2 style={{ marginTop: 24 }}>Registrar empleado</h2>{errorRoles && <p className={s.error} role="alert">{errorRoles}</p>}<AltaEmpleado roles={roles} /></section> : <CuentasEmpleados permisos={sesion.permisos} propioId={sesion.id} /> : seccion.id === "roles" ? <RolesPermisos permisosUsuario={sesion.permisos} /> : <Directorio historial={seccion.id === "historial"} /> : <section className={s.surface}><p>Tu cuenta no tiene acceso a esta sección.</p><Link href="/panel" className={s.secondary}>Volver al inicio</Link></section>}
    </main>
  </div>;
}
