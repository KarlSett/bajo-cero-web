"use client";
import { useRouter } from "next/navigation";
import { useEstadoDemo } from "../panel/gestion/contexto";
import { entrarDemo } from "../tienda/catalogo";
import s from "./cliente.module.css";

export default function ElegirCliente({ destino = "/catalogo" }: { destino?: string }) {
  const estado = useEstadoDemo();
  const router = useRouter();
  if (!estado) return <p className={s.cargando}>Cargando…</p>;
  return (
    <div className={s.perfiles}>
      {estado.clientes.filter(c => c.estado === "activo").map(c => (
        <button key={c.id} type="button" onClick={() => { entrarDemo(c.id); router.push(destino); }}>
          <strong>{c.nombre}</strong>
          <span>{c.tipo === "empresa" ? "Cliente empresa" : "Cliente particular"}{c.creditos.at(-1)?.estado === "habilitado" && " · Con crédito"}</span>
        </button>
      ))}
    </div>
  );
}
