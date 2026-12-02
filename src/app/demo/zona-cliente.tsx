"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { Actor, Cliente, Estado } from "@/negocio/tipos";
import { NegocioProvider, useEstadoDemo } from "../panel/gestion/contexto";
import { useClienteDemo } from "../tienda/catalogo";
import ElegirCliente from "./elegir-cliente";
import s from "./cliente.module.css";

type Props = { titulo: string; detalle: string; children: (cliente: Cliente, estado: Estado) => ReactNode };

/** Comprueba qué cliente está activo y le da acceso solo a sus acciones. */
export default function ZonaCliente({ titulo, detalle, children }: Props) {
  const ruta = usePathname();
  const clienteId = useClienteDemo();
  const estado = useEstadoDemo();
  const cliente = estado?.clientes.find(c => c.id === clienteId && c.estado === "activo");
  const actor: Actor = { tipo: "cliente", id: clienteId, nombre: cliente?.nombre ?? "", permisos: [] };
  return (
    <main className={s.pagina}>
      <header className={s.cabecera}><h1>{titulo}</h1><span>{detalle}</span></header>
      {!estado && <p className={s.cargando}>Cargando…</p>}
      {estado && !cliente && <section className={s.bloque}><h2>Elige tu cuenta</h2><ElegirCliente destino={ruta} /></section>}
      {estado && cliente && <NegocioProvider estado={estado} actor={actor}>{children(cliente, estado)}</NegocioProvider>}
    </main>
  );
}
