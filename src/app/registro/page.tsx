import type { Metadata } from "next";
import FormularioCuenta from "../ui/formulario-cuenta";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false, follow: false } };

export default function Registro() {
  return <FormularioCuenta modo="registro" />;
}
