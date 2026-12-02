"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useCarrito } from "./carrito";
import { useCatalogo } from "./catalogo";
import type { Producto } from "./datos";

type Vista = { tipo: "carrito" } | { tipo: "producto"; id: string } | null;
type Contexto = {
  vista: Vista; ultimoAgregado: string; aviso: string;
  abrirCarrito: () => void; abrirProducto: (id: string) => void; cerrar: () => void;
  agregar: (producto: Producto, cantidad: number) => boolean;
};
const Interacciones = createContext<Contexto | null>(null);

export function TiendaProvider({ children }: { children: ReactNode }) {
  const carrito = useCarrito();
  const { todosProductos, stock } = useCatalogo();
  const [vista, setVista] = useState<Vista>(null);
  const [ultimoAgregado, setUltimoAgregado] = useState("");
  const [aviso, setAviso] = useState("");
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (reloj.current) clearTimeout(reloj.current); }, []);
  function agregar(producto: Producto, cantidad: number) {
    if (!carrito.agregar(producto.id, cantidad)) {
      const limite = stock(producto.id);
      setAviso(limite !== null ? `Solo hay ${limite} disponibles. Revisa también lo que ya tienes en el carrito.` : "No se pudo agregar el producto. Revisa la cantidad y permite el almacenamiento de este sitio.");
      return false;
    }
    if (reloj.current) clearTimeout(reloj.current);
    setUltimoAgregado(producto.id); setAviso(""); setVista({ tipo: "carrito" });
    reloj.current = setTimeout(() => { setUltimoAgregado(""); reloj.current = null; }, 1800);
    return true;
  }
  return <Interacciones.Provider value={{ vista, ultimoAgregado, aviso, abrirCarrito: () => { setAviso(""); setVista({ tipo:"carrito" }); }, abrirProducto: id => { if (todosProductos.some(p=>p.id===id)) { setAviso(""); setVista({ tipo:"producto",id }); } }, cerrar: () => { setVista(null); setAviso(""); }, agregar }}>{children}</Interacciones.Provider>;
}

export function useTienda() {
  const contexto = useContext(Interacciones);
  if (!contexto) throw new Error("La interacción de la tienda necesita su proveedor.");
  return contexto;
}
