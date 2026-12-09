import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { leerSesion } from "@/lib/sesion";
import Marco from "../tienda/marco";
import Salir from "../tienda/salir";
import PerfilCliente from "./perfil-cliente";
import styles from "../tienda/tienda.module.css";

export const metadata: Metadata = { title: "Mi cuenta", robots: { index: false, follow: false } };

export default async function Cuenta() {
  const sesion = await leerSesion();
  if (!sesion) redirect("/login");
  if (sesion.tipo === "empleado") redirect("/panel");
  const cliente = sesion.cliente;
  const datos = [
    ["Nombre o razón social", cliente?.razonSocial || sesion.nombre],
    ["Usuario", sesion.usuario],
    ["Tipo de cuenta", cliente?.tipo || "Cliente"],
    [cliente?.nit ? "NIT" : "CI", cliente?.nit || cliente?.ci],
    ["Teléfono", cliente?.telefono],
    ["Correo", cliente?.correo],
  ];
  return (
    <Marco>
      <main className={styles.pagina}>
        <header className={styles.cabeceraPagina}>
          <p className={styles.etiqueta}>TU ESPACIO EN BAJO CERO</p>
          <h1>Mis datos.</h1>
          <p>Hola, {sesion.nombre}. Consulta o actualiza tus datos y direcciones de entrega.</p>
        </header>
        <section className={styles.resumen}>
          <dl className={styles.datosCuenta}>
            {datos.map(([nombre, valor]) => (
              <div key={nombre}>
                <dt>{nombre}</dt>
                <dd>{valor || "No informado"}</dd>
              </div>
            ))}
          </dl>
        </section>
        <PerfilCliente
          razonSocial={cliente?.razonSocial || sesion.nombre}
          telefono={cliente?.telefono || ""}
          correo={cliente?.correo || ""}
        />
        <nav className={styles.cuentaNav}>
          <Link className={styles.botonPrincipal} href="/">
            Volver al inicio
          </Link>
          <Link className={styles.botonSecundario} href="/carrito">
            Mi carrito
          </Link>
          <Link className={styles.botonSecundario} href="/compras">
            Historial de compras
          </Link>
          <Link className={styles.botonSecundario} href="/pedidos">
            Mis pedidos
          </Link>
          <Salir className={styles.botonVidrio} />
        </nav>
      </main>
    </Marco>
  );
}
