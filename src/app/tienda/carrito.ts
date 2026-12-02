"use client";
import { useMemo, useSyncExternalStore } from "react";
import { useCatalogo } from "./catalogo";
type Linea = { id: string; cantidad: number };
const clave = "bajocero-tienda-carrito-v1";
function suscribir(callback: () => void) {
  window.addEventListener("storage", callback); window.addEventListener("bajocero-carrito", callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener("bajocero-carrito", callback); };
}
function leer() { try { return localStorage.getItem(clave) || "[]"; } catch { return "[]"; } }
function interpretar(valor: string): Linea[] {
  try {
    const datos: unknown = JSON.parse(valor);
    if (!Array.isArray(datos)) return [];
    const unicos = new Map<string, number>();
    for (const fila of datos) if (fila && typeof fila.id === "string" && Number.isSafeInteger(fila.cantidad) && fila.cantidad > 0) unicos.set(fila.id, Math.min(fila.cantidad, 999));
    return Array.from(unicos, ([id, cantidad]) => ({ id, cantidad }));
  } catch { return []; }
}
function guardar(lineas: Linea[]) {
  try { localStorage.setItem(clave, JSON.stringify(lineas)); window.dispatchEvent(new Event("bajocero-carrito")); return true; } catch { return false; }
}
export function useCarrito() {
  const { productos, stock } = useCatalogo();
  const valor = useSyncExternalStore(suscribir, leer, () => "[]");
  const lineas = useMemo(() => interpretar(valor), [valor]);
  const items = lineas.flatMap(linea => { const producto = productos.find(p => p.id === linea.id); return producto ? [{ ...producto, cantidad: linea.cantidad }] : []; });
  return {
    items, cantidad: lineas.reduce((sum, item) => sum + item.cantidad, 0), total: items.reduce((sum, item) => sum + item.cantidad * item.precio, 0),
    agregar(id: string, cantidad: number) {
      if (!productos.some(p => p.id === id) || !Number.isSafeInteger(cantidad) || cantidad < 1 || cantidad > 999) return false;
      const actual = interpretar(leer()); const existe = actual.find(p => p.id === id);
      const limite = stock(id);
      if (limite !== null && (existe?.cantidad ?? 0) + cantidad > limite) return false;
      if (existe) { if (existe.cantidad + cantidad > 999) return false; existe.cantidad += cantidad; } else actual.push({ id, cantidad });
      return guardar(actual);
    },
    cambiar(id: string, cantidad: number) {
      if (!Number.isSafeInteger(cantidad)) return false;
      return guardar(interpretar(leer()).flatMap(p => p.id !== id ? [p] : cantidad > 0 ? [{ ...p, cantidad: Math.min(cantidad, 999) }] : []));
    },
    vaciar: () => guardar([]),
  };
}
