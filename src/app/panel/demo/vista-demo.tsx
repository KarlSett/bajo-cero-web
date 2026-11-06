"use client";
import { useMemo } from "react";
import Link from "next/link";
import Marca from "../../tienda/marca";
import { textoTienda, titulosTienda } from "../../tienda/fuentes";
import Tema from "../../ui/tema";
import CuentasEmpleados from "../cuentas-empleados";
import RolesPermisos from "../roles-permisos";
import AltaEmpleado from "../alta-empleado";
import { AccesoApi } from "../acceso-api";
import useConsulta from "../use-consulta";
import type { Rol } from "@/lib/personal";
import { crearApiDemo, perfilesDemo } from "./simulacion";
import Icono from "./icono";
import Catalogo from "./catalogo";
import Clientes from "./clientes";
import s from "../centro.module.css";

const modulos = [
  { id: "catalogo", titulo: "Catálogo", permiso: "catalogo.demo", detalle: "Productos de prueba para la tienda." },
  { id: "clientes", titulo: "Clientes", permiso: "clientes.leer", detalle: "Nuestro directorio de clientes." },
  { id: "historial", titulo: "Historial", permiso: "clientes.historial.leer", detalle: "Compras y pedidos de clientes." },
  { id: "empleados", titulo: "Empleados", permiso: "empleados.leer", detalle: "Personas, cuentas y acceso al sistema." },
  { id: "roles", titulo: "Roles y permisos", permiso: "roles.leer", detalle: "Cada responsabilidad, con su acceso." },
];
export default function VistaDemo({ perfil, vista, alta }: { perfil: keyof typeof perfilesDemo; vista: string; alta: boolean }) {
  const api = useMemo(() => crearApiDemo(perfil), [perfil]);
  const { nombre, permisos } = perfilesDemo[perfil];
  const visibles = modulos.filter(m => permisos.includes(m.permiso));
  const seccion = visibles.find(m => m.id === vista);
  const enlace = (id: string) => `/panel/demo?perfil=${perfil}&vista=${id}`;
  const inicio = vista === "inicio";
  return <AccesoApi value={api}><div className={`${s.panel} ${textoTienda.variable} ${titulosTienda.variable}`}><aside className={s.sidebar}><Link href={enlace("inicio")} className={s.logo} aria-label="Bajo Cero, inicio de demostración"><Marca tono="claro" /></Link><small>ESPACIO DEL EQUIPO</small><nav aria-label="Menú de demostración"><Link className={s.navLink} href={enlace("inicio")} aria-current={inicio ? "page" : undefined}><Icono nombre="inicio" />Inicio<span>↗</span></Link>{visibles.map(m => <Link key={m.id} className={s.navLink} href={enlace(m.id)} aria-current={vista === m.id ? "page" : undefined}><Icono nombre={m.id} />{m.titulo}<span>↗</span></Link>)}</nav><div className={s.perfil}><span className={s.avatar}>{nombre.slice(0, 2).toUpperCase()}</span><div><strong>{nombre}</strong><small>Perfil de prueba</small></div></div><Link className={s.navLink} href="/login?tipo=empleado">Acceder con cuenta real ↗</Link></aside><main className={s.main}><div className={s.topbar}><span>BAJO CERO / {seccion?.titulo || "Inicio"}</span><div><Link href="/">Ver la tienda ↗</Link><Tema compacto /></div></div><div className={s.demo}><strong>Demostración local.</strong> Datos ficticios, sin conexión a Render. Los cambios se conservan en esta pestaña.{Object.entries(perfilesDemo).map(([id, p]) => <Link key={id} href={`/panel/demo?perfil=${id}`} aria-current={id === perfil ? "page" : undefined}>{p.nombre}</Link>)}</div><header className={s.header}><div><p className={s.etiqueta}>GESTIÓN QUE FLUYE</p><h1>{inicio ? "Hola, equipo." : seccion?.titulo || "Vista sin acceso"}</h1><p>{inicio ? "Todo empieza con un buen equipo. Este es tu espacio para organizarlo." : seccion?.detalle || "Este perfil de prueba no tiene permiso para abrir esta sección."}</p></div><span className={s.badge}>{nombre}</span></header>{inicio ? <><section className={s.hero}><p className={s.etiqueta}>DE CHUQUISACA, PARA TU MESA.</p><h2>Cuidamos el agua.<br />Y a quienes la hacen llegar.</h2><p>Un equipo organizado, una mejor experiencia para nuestros clientes.</p></section><div className={s.cards}>{visibles.map(m => <Link key={m.id} href={enlace(m.id)} className={s.card}><span><Icono nombre={m.id} /><span>↗</span></span><h3>{m.titulo}</h3><p>{m.detalle}</p></Link>)}</div><section className={s.surface}><h2>Tu lugar en el equipo.</h2><p>Perfil de prueba: {nombre}. Cambia de perfil para comprobar qué secciones están disponibles.</p><div className={s.actions}>{permisos.map(p => <span className={s.badge} key={p}>{p}</span>)}</div></section></> : !seccion ? <section className={s.surface}><h2>Esta sección necesita otro permiso.</h2><Link href={enlace("inicio")} className={s.secondary}>Volver al inicio</Link></section> : seccion.id === "empleados" ? alta && permisos.includes("empleados.crear") ? <AltaDemo volver={enlace("empleados")} /> : <CuentasEmpleados key={perfil} permisos={permisos} propioId={1} rutaAlta={`${enlace("empleados")}&alta=1`} /> : seccion.id === "roles" ? <RolesPermisos permisosUsuario={permisos} /> : <section className={s.surface}>{seccion.id === "catalogo" ? <Catalogo /> : seccion.id === "clientes" ? <Clientes /> : <><h2>Historial de ejemplo</h2><p>Pedido DEMO-01 · Entregado · Bs 45,00</p><p>Pedido DEMO-02 · Pendiente · Bs 30,00</p><p>Registros ficticios para demostrar el acceso del perfil vendedor.</p></>}</section>}</main></div></AccesoApi>;
}
function AltaDemo({ volver }: { volver: string }) {
  const { datos, error, cargando } = useConsulta<Rol[]>("roles", []);
  return <section className={s.surface}><Link href={volver} className={s.secondary}>← Volver a empleados</Link><h2 style={{ marginTop: 24 }}>Registrar empleado de prueba</h2>{error && <p className={s.error} role="alert">{error}</p>}{cargando ? <div className={s.loading}>Cargando roles…</div> : <AltaEmpleado roles={datos.filter(r => r.estado === "activo").map(r => ({ id: r.rolId, nombre: r.nombre }))} />}</section>;
}
