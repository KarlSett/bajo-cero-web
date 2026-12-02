"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { estadoPago } from "@/negocio/comercial";
import type { Cliente, Estado } from "@/negocio/tipos";
import { fecha, moneda, textoEstado } from "../../panel/gestion/textos";
import { Insignia } from "../../panel/gestion/ui";
import ZonaCliente from "../zona-cliente";
import s from "../cliente.module.css";

const terminados = ["entregado", "retirado", "cancelado"];
const filtros = { todos: "Todos", curso: "En curso", terminados: "Terminados" };

export default function ListaPedidos() {
  return (
    <ZonaCliente titulo="Mis pedidos" detalle="Mira en qué va cada pedido y vuelve a pedir tus favoritos.">
      {(cliente, estado) => <Lista cliente={cliente} estado={estado} />}
    </ZonaCliente>
  );
}

function Lista({ cliente, estado }: { cliente: Cliente; estado: Estado }) {
  const [filtro, setFiltro] = useState<keyof typeof filtros>("todos");
  const ventas = estado.ventas.filter(v => v.clienteId === cliente.id).reverse();
  const visibles = ventas.filter(v => {
    const pedido = estado.pedidos.find(p => p.ventaId === v.id);
    const terminado = pedido ? terminados.includes(pedido.estado) : v.estado !== "pendiente";
    return filtro === "todos" || terminado === (filtro === "terminados");
  });
  return (
    <>
      <div className={s.filtros}>
        {(Object.keys(filtros) as (keyof typeof filtros)[]).map(id => <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{filtros[id]}</button>)}
      </div>
      {!visibles.length && (
        <section className={s.vacio}>
          <h2>No hay pedidos aquí</h2>
          <p>Elige tus productos y haz tu primer pedido.</p>
          <Link className={s.boton} href="/catalogo">Ver productos</Link>
        </section>
      )}
      <div className={s.tarjetas}>
        {visibles.map(venta => {
          const pedido = estado.pedidos.find(p => p.ventaId === venta.id);
          const contenido = (
            <>
              <div className={s.miniaturas}>
                {venta.lineas.slice(0, 4).map(l => {
                  const imagen = estado.productos.find(p => p.id === l.productoId)?.imagen;
                  return imagen && <span key={l.productoId}><Image src={imagen} alt="" fill sizes="64px" quality={90} unoptimized={imagen.startsWith("data:")} /></span>;
                })}
              </div>
              <div>
                <strong>{pedido ? `Pedido #${pedido.id}` : `Compra en el local #${venta.id}`}</strong>
                <small>{fecha(venta.fecha)} · {venta.lineas.map(l => `${l.cantidad} × ${l.nombre}`).join(", ")}</small>
              </div>
              <div className={s.estados}>
                <Insignia estado={pedido?.estado ?? venta.estado} />
                <Insignia estado={estadoPago(estado, venta)}>Pago: {textoEstado(estadoPago(estado, venta)).toLowerCase()}</Insignia>
                <b>{moneda(venta.total)}</b>
              </div>
            </>
          );
          return pedido
            ? <Link key={venta.id} href={`/demo/pedidos/${pedido.id}`}>{contenido}</Link>
            : <article key={venta.id}>{contenido}</article>;
        })}
      </div>
    </>
  );
}
