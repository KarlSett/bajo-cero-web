import Link from "next/link";
import FormularioCuenta from "../../ui/formulario-cuenta";
import Catalogo from "./catalogo";
import Clientes from "./clientes";
import Empleados from "./empleados";
import { equipoDemo } from "./equipo-demo";
import Icono from "./icono";
import styles from "./panel.module.css";

const secciones = [
  { id: "catalogo", titulo: "Catálogo", permiso: "catalogo.demo", detalle: "Registra productos para la tienda.", ejemplo: [] },
  { id: "clientes", titulo: "Clientes", permiso: "clientes.leer", detalle: "Consulta de clientes registrados.", ejemplo: [] },
  { id: "historial", titulo: "Historial", permiso: "clientes.historial.leer", detalle: "Consulta de compras y pedidos de clientes.", ejemplo: ["Pedido DEMO-01 · Entregado", "Pedido DEMO-02 · Pendiente"] },
  { id: "empleados", titulo: "Empleados", permiso: "empleados.leer", detalle: "Consulta de cuentas de empleados.", ejemplo: ["Personal Demo A · Activo", "Personal Demo B · Activo"] },
  { id: "roles", titulo: "Roles y permisos", permiso: "roles.leer", detalle: "Vista de referencia para la gestión de roles de PB-40.", ejemplo: ["Administrador", "Gerente", "Vendedor"] },
] as const;

// Perfiles ficticios. La integración real usará permisos efectivos de la API.
const perfiles = {
  admin: { nombre: "Administrador", permisos: ["catalogo.demo", "clientes.leer", "clientes.historial.leer", "empleados.leer", "empleados.crear", "roles.leer"] },
  gerente: { nombre: "Gerente", permisos: ["catalogo.demo", "empleados.leer"] },
  vendedor: { nombre: "Vendedor", permisos: ["clientes.leer", "clientes.historial.leer"] },
} satisfies Record<string, { nombre: string; permisos: string[] }>;

export default async function PanelDemo({
  searchParams,
}: {
  searchParams: Promise<{ perfil?: string; vista?: string; alta?: string }>;
}) {
  const { perfil, vista, alta } = await searchParams;
  const activo = perfil === "gerente" || perfil === "vendedor" ? perfil : "admin";
  const { nombre, permisos } = perfiles[activo];
  const visibles = secciones.filter(({ permiso }) => permisos.includes(permiso));
  const inicio = !vista || vista === "inicio";
  const seccion = visibles.find(({ id }) => id === vista);
  const puedeRegistrar = seccion?.id === "empleados" && permisos.includes("empleados.crear");
  const mostrarAlta = puedeRegistrar && alta === "1";
  const enlace = (id: string) => `/panel/demo?perfil=${activo}&vista=${id}`;

  return (
    <div className={styles.panel}>
      <aside className={styles.sidebar}>
        <header className={styles.marcaPanel}><span aria-hidden="true">B</span><div><strong>BajoCero</strong><small>Panel de empleados</small></div></header>
        <nav aria-label="Menú de empleados">
          <Link href={enlace("inicio")} aria-current={inicio ? "page" : undefined}><Icono nombre="inicio" /> Inicio</Link>
          {visibles.map(({ id, titulo }) => (
            <Link key={id} href={enlace(id)} aria-current={vista === id ? "page" : undefined}><Icono nombre={id} /> {titulo}</Link>
          ))}
        </nav>
        <h2>Próximamente</h2>
        <ul>{["Inventario", "Producción", "Ventas", "Reparto", "Reportes"].map((modulo) => <li key={modulo}>{modulo}</li>)}</ul>
        <div className={styles.perfilPanel}><span aria-hidden="true">{nombre.slice(0, 2).toUpperCase()}</span><div><strong>{nombre}</strong><small>Perfil de demostración</small></div></div><Link href="/">Volver a la portada</Link>
      </aside>
      <main className={styles.contenido}>
        <header className={styles.cabecera}>
          <p className={styles.insignia}>Simulación local · Datos ficticios</p>
          <h1>{inicio ? "Inicio" : seccion?.titulo ?? "Vista sin acceso"}</h1>
          <nav aria-label="Cambiar perfil de prueba" className={styles.perfiles}>
            {Object.entries(perfiles).map(([id, perfil]) => (
              <Link key={id} href={`/panel/demo?perfil=${id}`} aria-current={activo === id ? "true" : undefined}>{perfil.nombre}</Link>
            ))}
          </nav>
        </header>
        {inicio && (
          <>
            <section className={styles.resumen}>
              <p>BAJOCERO / OPERACIONES</p>
              <h2>Tu centro de trabajo</h2>
              <p>Consulta los módulos disponibles para el perfil {nombre}.</p>
            </section>
            <div className={styles.metricas}>
              {visibles.map(({ id, titulo, ejemplo }) => (
                <Link key={id} data-seccion={id} href={enlace(id)}>
                  <span>{titulo}</span>
                  <strong>{id === "catalogo" ? "Abrir catálogo" : id === "clientes" ? "Ver directorio" : id === "empleados" ? equipoDemo.length : ejemplo.length}</strong>
                  <small>{id === "catalogo" ? "Productos de la tienda" : id === "clientes" ? "Búsqueda y datos de contacto" : "Registros de ejemplo"}</small>
                </Link>
              ))}
            </div>
          </>
        )}
        {inicio ? (
          <div className={styles.grilla}>
            <section className={styles.tarjeta}>
              <h2>Accesos rápidos</h2>
              {visibles.map(({ id, titulo, detalle }) => (
                <Link className={styles.acceso} key={id} href={enlace(id)}><strong>{titulo}</strong><span>{detalle}</span></Link>
              ))}
            </section>
            <section className={styles.tarjeta}>
              <h2>Perfil de prueba</h2>
              <p>{nombre}</p>
              <h3>Permisos simulados</h3>
              <ul>{permisos.map((permiso) => <li key={permiso}><code>{permiso}</code></li>)}</ul>
            </section>
          </div>
        ) : (
          <section className={styles.tarjeta}>
            {seccion ? <>
              <p>{seccion.detalle}</p>
              {puedeRegistrar && !mostrarAlta && (
                <Link className={styles.primario} href={enlace("empleados") + "&alta=1"}>+ Registrar empleado</Link>
              )}
              {mostrarAlta && (
                <div className={styles.alta}>
                  <Link href={enlace("empleados")}>Volver a la lista</Link>
                  <FormularioCuenta modo="empleado" />
                </div>
              )}
              {seccion.id === "catalogo" ? <Catalogo /> : seccion.id === "clientes" ? <Clientes /> : seccion.id === "empleados" ? <Empleados filas={equipoDemo} /> : <ul className={styles.ejemplos}>{seccion.ejemplo.map((fila) => <li key={fila}>{fila}</li>)}</ul>}
            </> : <>
              <p>El perfil {nombre} no tiene acceso a esta vista de la demo.</p>
              <Link href={enlace("inicio")}>Volver al inicio del panel</Link>
            </>}
          </section>
        )}
      </main>
    </div>
  );
}
