import Link from "next/link";
import { nombreRol, perfilesDemo } from "../panel/demo/simulacion";
import ElegirCliente from "./elegir-cliente";
import rutaVolver from "./volver";
import s from "./cliente.module.css";

const detalles: Record<string, string> = {
  administrador: "Usa todas las secciones y define los permisos.",
  gerente: "Revisa la operación y los reportes, y autoriza créditos.",
  vendedor: "Atiende ventas, clientes, pagos y pedidos.",
  almacenero: "Controla productos, compras e insumos.",
  produccion: "Maneja recetas, órdenes y lotes.",
  reparto: "Organiza vehículos, recorridos y entregas.",
};

export default async function Demo({ searchParams }: { searchParams: Promise<{ volver?: string }> }) {
  const { volver } = await searchParams;
  return (
    <main className={s.pagina}>
      <header className={s.cabecera}>
        <p>Bienvenido</p>
        <h1>¿Cómo quieres entrar?</h1>
        <span>Elige tu cuenta para hacer pedidos, o entra al panel con tu rol del equipo.</span>
      </header>
      <section className={s.bloque}>
        <h2>Clientes</h2>
        <ElegirCliente destino={rutaVolver(volver)} />
      </section>
      <section className={s.bloque} id="equipo">
        <h2>Equipo de Bajo Cero</h2>
        <div className={s.perfiles}>
          {Object.entries(perfilesDemo).map(([id, rol]) => (
            <Link key={id} href={`/panel/demo?perfil=${id}`}><strong>{nombreRol(rol)}</strong><span>{detalles[rol]}</span></Link>
          ))}
        </div>
      </section>
    </main>
  );
}
