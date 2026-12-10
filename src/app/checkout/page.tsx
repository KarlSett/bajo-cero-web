import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { leerSesion } from "@/lib/sesion";
import Marco from "../tienda/marco";
import CheckoutReal from "./checkout-real";
import styles from "../tienda/tienda.module.css";

export const metadata: Metadata = { title: "Finalizar pedido", robots: { index: false, follow: false } };

export default async function Checkout() {
  const sesion = await leerSesion();
  if (!sesion || sesion.tipo !== "cliente") redirect("/login?volver=/checkout");
  return (
    <Marco>
      <main className={styles.pagina}>
        <header className={styles.cabeceraPagina}>
          <p className={styles.etiqueta}>UN PASO MÁS CERCA</p>
          <h1>Confirma tu pedido.</h1>
          <p>Hola, {sesion.nombre}. Elige la entrega y forma de pago para enviar tu pedido.</p>
        </header>
        <CheckoutReal
          nombreCliente={sesion.nombre}
          telefonoCliente={sesion.cliente?.telefono ?? ""}
        />
      </main>
    </Marco>
  );
}
