"use client";
import { useMemo, useSyncExternalStore } from "react";
import { leerEstado, suscribir } from "@/negocio/almacen";
import { promocionVigente } from "@/negocio/comercial";
import { disponible } from "@/negocio/inventario";
import type { Estado, Promocion } from "@/negocio/tipos";
import { productos as oficiales, type Producto } from "./datos";

const CLAVE = "bajocero-demo-cliente";
const EVENTO = "bajocero-demo-cliente";

function escuchar(avisar: () => void) {
  window.addEventListener("storage", avisar);
  window.addEventListener(EVENTO, avisar);
  return () => { window.removeEventListener("storage", avisar); window.removeEventListener(EVENTO, avisar); };
}
function leerCliente() {
  try { return Number(localStorage.getItem(CLAVE)) || 0; } catch { return 0; }
}

export function entrarDemo(clienteId: number) {
  localStorage.setItem(CLAVE, String(clienteId));
  window.dispatchEvent(new Event(EVENTO));
}
export function salirDemo() {
  localStorage.removeItem(CLAVE);
  window.dispatchEvent(new Event(EVENTO));
}

/** ID del cliente de prueba, o 0 si la tienda está en modo normal. */
export const useClienteDemo = () => useSyncExternalStore(escuchar, leerCliente, () => 0);

const sinSuscripcion = () => () => {};
const sinEstado = () => null;

/**
 * Modo normal: catálogo oficial, sin datos de stock.
 * Modo demostración: productos, stock y promociones del panel de prueba.
 */
export function useCatalogo() {
  const clienteId = useClienteDemo();
  const demo = clienteId > 0;
  const estado = useSyncExternalStore<Estado | null>(demo ? suscribir : sinSuscripcion, demo ? leerEstado : sinEstado, sinEstado);
  return useMemo(() => {
    const productos: Producto[] = estado ? estado.productos.filter(p => p.estado === "activo") : oficiales;
    const promociones: Promocion[] = estado ? estado.promociones.filter(p => promocionVigente(p)) : [];
    return {
      demo: !!estado,
      productos,
      promociones,
      /** null significa que el stock todavía no se puede consultar. */
      stock: (id: string) => (estado ? disponible(estado, id) : null),
    };
  }, [estado]);
}
