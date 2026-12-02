"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Sesion } from "@/lib/sesion";
import { apiPersonal, type Rol } from "@/lib/personal";
import { crearCachePanel } from "@/lib/cache-panel";
import Link from "./enlace-panel";
import Salir from "../tienda/salir";
import Icono from "./demo/icono";
import AltaEmpleado from "./alta-empleado";
import CuentasEmpleados from "./cuentas-empleados";
import RolesPermisos from "./roles-permisos";
import Directorio from "./directorio";
import MarcoPanel, { gruposPermitidos, type Grupo } from "./gestion/marco-panel";
import { AccesoApi } from "./acceso-api";
import useConsulta from "./use-consulta";
import s from "./centro.module.css";

const grupos: Grupo[] = [
  { nombre: "Clientes", modulos: [
    { id: "clientes", titulo: "Clientes", permiso: "clientes.leer", detalle: "Consulta los datos de los clientes." },
    { id: "historial", titulo: "Historial", permiso: "clientes.historial.leer", detalle: "Revisa las compras y los pedidos de cada cliente." },
  ] },
  { nombre: "Equipo", modulos: [
    { id: "empleados", titulo: "Empleados", permiso: "empleados.leer", detalle: "Administra las cuentas y los roles del equipo." },
    { id: "roles", titulo: "Roles y permisos", permiso: "roles.leer", detalle: "Elige qué puede hacer cada rol." },
  ] },
];
const enlace = (vista: string) => (vista === "inicio" ? "/panel" : `/panel?vista=${vista}`);

type Props = { sesionInicial: Sesion; errorInicial: string };
export default function PanelCliente(props: Props) {
  const [consultar] = useState(() => crearCachePanel(apiPersonal));
  return <AccesoApi value={consultar}><PanelNavegable {...props} /></AccesoApi>;
}

function PanelNavegable({ sesionInicial, errorInicial }: Props) {
  const parametros = useSearchParams();
  const query = parametros.toString();
  const ultimaVista = useRef(query);
  const router = useRouter();
  const [sesion, setSesion] = useState(sesionInicial);
  const [errorSesion, setErrorSesion] = useState(errorInicial);
  const vista = parametros.get("vista");
  const alta = parametros.get("alta");
  useEffect(() => {
    if (query === ultimaVista.current) return;
    ultimaVista.current = query;
    const control = new AbortController();
    // Se actualiza el contexto en segundo plano, sin bloquear el cambio de sección.
    fetch("/api/sesion", { cache: "no-store", signal: control.signal }).then(async r => {
      const datos = await r.json();
      if (!r.ok) throw new Error("No se pudo verificar el acceso. Vuelve a intentar.");
      if (!datos.sesion || datos.sesion.tipo !== "empleado") { router.replace("/login?tipo=empleado"); return; }
      setSesion(datos.sesion); setErrorSesion("");
    }).catch(e => { if (!control.signal.aborted) setErrorSesion(e instanceof Error ? e.message : "No se pudo verificar el acceso."); });
    return () => control.abort();
  }, [query, router]);
  const visibles = errorSesion ? [] : gruposPermitidos(grupos, sesion.permisos);
  const seccion = visibles.flatMap(g => g.modulos).find(m => m.id === vista);
  const inicio = !vista || vista === "inicio";
  const mostrarAlta = seccion?.id === "empleados" && alta === "1" && sesion.permisos.includes("empleados.crear");
  const rol = sesion.roles.join(" · ") || "Personal";
  const titulo = inicio ? "Inicio" : mostrarAlta ? "Registrar empleado" : seccion?.titulo ?? "Sección sin acceso";
  return (
    <MarcoPanel
      grupos={visibles} vista={vista ?? "inicio"} enlace={enlace} titulo={titulo} persona={sesion.nombre} rol={rol}
      detalle={inicio ? "Las secciones disponibles para tu cuenta." : seccion?.detalle ?? "Esta sección no está habilitada para tu cuenta."}
      pie={<Salir />}
    >
      {errorSesion && (
        <p role="alert" className={s.error}>{errorSesion} <button className={s.secondary} onClick={() => window.location.reload()}>Volver a intentar</button></p>
      )}
      {inicio && <InicioReal sesion={sesion} grupos={visibles} />}
      {!inicio && !seccion && (
        <section className={s.surface}><p>Tu cuenta no tiene acceso a esta sección.</p><Link href="/panel" className={s.secondary}>Volver al inicio</Link></section>
      )}
      {seccion?.id === "empleados" && !mostrarAlta && <CuentasEmpleados permisos={sesion.permisos} propioId={sesion.id} />}
      {mostrarAlta && (
        <section className={s.surface}><Link href="/panel?vista=empleados" className={s.secondary}>← Volver a empleados</Link><RegistrarEmpleado /></section>
      )}
      {seccion?.id === "roles" && <RolesPermisos permisosUsuario={sesion.permisos} />}
      {(seccion?.id === "clientes" || seccion?.id === "historial") && <Directorio key={seccion.id} historial={seccion.id === "historial"} />}
    </MarcoPanel>
  );
}

function InicioReal({ sesion, grupos: visibles }: { sesion: Sesion; grupos: Grupo[] }) {
  return (
    <>
      <section className={s.hero}>
        <p className={s.etiqueta}>Tu espacio de trabajo</p>
        <h2>Hola, {sesion.nombre.split(" ")[0]}.</h2>
        <p>Elige una sección para empezar. Solo ves lo que tu rol puede usar.</p>
      </section>
      <div className={s.cards}>
        {visibles.flatMap(g => g.modulos).map(m => (
          <Link className={s.card} href={enlace(m.id)} key={m.id}><span><Icono nombre={m.id} /><span>↗</span></span><h3>{m.titulo}</h3><p>{m.detalle}</p></Link>
        ))}
      </div>
      <section className={s.surface}>
        <div className={s.row}><h2>Tu cuenta</h2><span className={s.badge} data-activo>Sesión iniciada</span></div>
        <p>{sesion.nombre} · {sesion.usuario} · {sesion.roles.join(" · ") || "Sin roles vigentes"}</p>
        <details>
          <summary>Ver mis permisos ({sesion.permisos.length})</summary>
          <div className={s.actions}>{sesion.permisos.map(p => <span className={s.badge} key={p}>{p}</span>)}</div>
        </details>
      </section>
      <section className={s.surface}>
        <h2>Conoce el panel completo</h2>
        <p>Ventas, inventario, producción y reparto están listos para probar con datos ficticios. Se conectarán aquí cuando el backend esté terminado.</p>
        <Link className={s.secondary} href="/panel/demo">Abrir la demostración</Link>
      </section>
    </>
  );
}

function RegistrarEmpleado() {
  const { datos, error, cargando } = useConsulta<Rol[]>("roles", []);
  if (cargando) return <div className={s.loading} role="status">Cargando los roles disponibles…</div>;
  if (error) return <p className={s.error} role="alert">{error}</p>;
  return <AltaEmpleado roles={datos.filter(r => r.estado === "activo").map(r => ({ id: r.rolId, nombre: r.nombre }))} />;
}
