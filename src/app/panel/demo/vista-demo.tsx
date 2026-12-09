"use client";
import { useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import type { Rol } from "@/lib/personal";
import { reiniciarDemo } from "@/negocio/almacen";
import { alertasActivas } from "@/negocio/alertas";
import { AccesoApi } from "../acceso-api";
import AltaEmpleado from "../alta-empleado";
import base from "../centro.module.css";
import CuentasEmpleados from "../cuentas-empleados";
import Link from "../enlace-panel";
import Clientes from "../gestion/clientes";
import { Compras, Insumos, Proveedores } from "../gestion/compras";
import { NegocioProvider, useEstadoDemo } from "../gestion/contexto";
import { Alertas, Auditoria, Inicio, Reportes } from "../gestion/control";
import Inventario from "../gestion/inventario";
import MarcoPanel, { gruposPermitidos } from "../gestion/marco-panel";
import { gruposDemo } from "../gestion/modulos";
import Pedidos from "../gestion/pedidos";
import Prestamos from "../gestion/prestamos";
import Produccion from "../gestion/produccion";
import Productos from "../gestion/productos";
import Promociones from "../gestion/promociones";
import Reparto from "../gestion/reparto";
import { Boton, Confirmar } from "../gestion/ui";
import Vehiculos from "../gestion/vehiculos";
import VentaLocal from "../gestion/venta-local";
import Ventas from "../gestion/ventas";
import Zonas from "../gestion/zonas";
import Loading from "../loading";
import RolesPermisos from "../roles-permisos";
import useConsulta from "../use-consulta";
import { actorDePerfil, crearApiDemo, nombreRol, perfilesDemo, type PerfilDemo } from "./simulacion";
import s from "../gestion/gestion.module.css";

export default function VistaDemo() {
  const parametros = useSearchParams();
  const perfilParam = parametros.get("perfil") ?? "";
  const perfil: PerfilDemo = perfilParam in perfilesDemo ? (perfilParam as PerfilDemo) : "admin";
  const vista = parametros.get("vista") || "inicio";
  const alta = parametros.get("alta") === "1";
  const estado = useEstadoDemo();
  const api = useMemo(() => crearApiDemo(perfil), [perfil]);
  const actor = useMemo(() => estado && actorDePerfil(estado, perfil), [estado, perfil]);
  const [reiniciar, setReiniciar] = useState(false);
  if (!estado || !actor) return <Loading />;

  const grupos = gruposPermitidos(gruposDemo, actor.permisos);
  const modulo = grupos.flatMap(g => g.modulos).find(m => m.id === vista);
  const enlace = (id: string) => `/panel/demo?perfil=${perfil}&vista=${id}`;
  const inicio = vista === "inicio";
  const avisos = {
    pedidos: estado.pedidos.filter(p => p.estado === "confirmado").length,
    ventas: estado.pagos.filter(p => p.estado === "pendiente").length,
    alertas: alertasActivas(estado).filter(a => a.urgente).length,
  };
  const vistas: Record<string, () => ReactNode> = {
    "venta-local": () => <VentaLocal />, pedidos: () => <Pedidos />, ventas: () => <Ventas />, clientes: () => <Clientes />,
    promociones: () => <Promociones />, prestamos: () => <Prestamos />, productos: () => <Productos />, inventario: () => <Inventario />,
    produccion: () => <Produccion />, compras: () => <Compras />, insumos: () => <Insumos />, proveedores: () => <Proveedores />,
    reparto: () => <Reparto />, vehiculos: () => <Vehiculos />, zonas: () => <Zonas />,
    alertas: () => <Alertas enlace={enlace} />, reportes: () => <Reportes />, auditoria: () => <Auditoria />,
    roles: () => <RolesPermisos permisosUsuario={actor.permisos} />,
    empleados: () => (alta && actor.permisos.includes("empleados.crear")
      ? <AltaDemo volver={enlace("empleados")} />
      : <CuentasEmpleados permisos={actor.permisos} propioId={actor.id} rutaAlta={`${enlace("empleados")}&alta=1`} />),
  };

  return (
    <AccesoApi value={api}>
      <NegocioProvider estado={estado} actor={actor}>
        <MarcoPanel
          grupos={grupos} vista={vista} enlace={enlace} avisos={avisos} tienda="/demo"
          titulo={inicio ? "Inicio" : modulo?.titulo ?? "Sección sin acceso"}
          detalle={inicio ? "Lo importante de hoy, en un solo lugar." : modulo?.detalle ?? "Este rol no puede abrir esta sección."}
          persona={actor.nombre} rol={nombreRol(perfilesDemo[perfil])}
          cabecera={(
            <div className={s.barraDemo}>
              <span>Estás viendo el panel con el rol que elijas.</span>
              <label>Ver como
                <select value={perfil} onChange={e => window.history.pushState(null, "", `/panel/demo?perfil=${e.target.value}&vista=inicio`)}>
                  {Object.entries(perfilesDemo).map(([id, rol]) => <option key={id} value={id}>{nombreRol(rol)}</option>)}
                </select>
              </label>
              <Boton onClick={() => setReiniciar(true)}>Reiniciar datos</Boton>
            </div>
          )}
          pie={<Link className={base.navLink} href="/login?tipo=empleado">Entrar con una cuenta real</Link>}
        >
          {inicio ? <Inicio grupos={grupos} enlace={enlace} /> : modulo ? vistas[modulo.id]() : (
            <section className={base.surface}><p>Pide acceso a una persona administradora o prueba con otro rol.</p><Link className={base.secondary} href={enlace("inicio")}>Volver al inicio</Link></section>
          )}
        </MarcoPanel>
        {reiniciar && <Confirmar titulo="Reiniciar los datos" boton="Borrar y empezar de nuevo" peligro cerrar={() => setReiniciar(false)}
          detalle="Se borrarán los pedidos, ventas y cambios guardados en este navegador y se cargarán los datos iniciales."
          aceptar={async () => reiniciarDemo()} />}
      </NegocioProvider>
    </AccesoApi>
  );
}

function AltaDemo({ volver }: { volver: string }) {
  const { datos, error, cargando } = useConsulta<Rol[]>("roles", []);
  return (
    <section className={base.surface}>
      <Link href={volver} className={base.secondary}>← Volver a empleados</Link>
      <h2 className={s.tituloAlta}>Registrar empleado</h2>
      <p className={base.notice}>Esta versión no guarda contraseñas. No escribas una contraseña real.</p>
      {error && <p className={base.error} role="alert">{error}</p>}
      {cargando ? <div className={base.loading}>Cargando roles…</div> : <AltaEmpleado roles={datos.filter(r => r.estado === "activo").map(r => ({ id: r.rolId, nombre: r.nombre }))} />}
    </section>
  );
}
