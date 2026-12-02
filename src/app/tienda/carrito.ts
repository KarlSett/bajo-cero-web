"use client";
import { useMemo, useSyncExternalStore } from "react";
import { useCatalogo, type ProductoTienda } from "./catalogo";

type Linea = {
  id: string;
  cantidad: number;
  formatoId?: number;
  nombre?: string;
  presentacion?: string;
  precio?: number;
  imagen?: string;
  categoria?: string;
};

const clave = "bajocero-tienda-carrito-v1";

function suscribir(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("bajocero-carrito", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("bajocero-carrito", callback);
  };
}
function leer() { try { return localStorage.getItem(clave) || "[]"; } catch { return "[]"; } }
function interpretar(valor: string): Linea[] {
  try {
    const datos: unknown = JSON.parse(valor);
    if (!Array.isArray(datos)) return [];
    const unicos = new Map<string, Linea>();
    for (const fila of datos) {
      if (fila && typeof fila.id === "string" && Number.isSafeInteger(fila.cantidad) && fila.cantidad > 0) {
        unicos.set(fila.id, {
          id: fila.id,
          cantidad: Math.min(fila.cantidad, 999),
          formatoId: typeof fila.formatoId === "number" ? fila.formatoId : undefined,
          nombre: typeof fila.nombre === "string" ? fila.nombre : undefined,
          presentacion: typeof fila.presentacion === "string" ? fila.presentacion : undefined,
          precio: typeof fila.precio === "number" ? fila.precio : undefined,
          imagen: typeof fila.imagen === "string" ? fila.imagen : undefined,
          categoria: typeof fila.categoria === "string" ? fila.categoria : undefined,
        });
      }
    }
    return Array.from(unicos.values());
  } catch { return []; }
}
function guardar(lineas: Linea[]) {
  try { localStorage.setItem(clave, JSON.stringify(lineas)); window.dispatchEvent(new Event("bajocero-carrito")); return true; } catch { return false; }
}
export function useCarrito() {
  const { todosProductos, stock } = useCatalogo();
  const valor = useSyncExternalStore(suscribir, leer, () => "[]");
  const lineas = useMemo(() => interpretar(valor), [valor]);
  const items = useMemo(() => lineas.flatMap(linea => {
    const producto: ProductoTienda | undefined = todosProductos.find(p => p.id === linea.id) ?? (
      linea.nombre && typeof linea.precio === "number"
        ? {
            id: linea.id, nombre: linea.nombre, presentacion: linea.presentacion || "",
            precio: linea.precio, imagen: linea.imagen || "/catalogo-oficial/botellon-20l.webp",
            categoria: linea.categoria || "Productos", descripcion: "", pagina: 1, formatoId: linea.formatoId,
          }
        : undefined
    );
    return producto ? [{ ...producto, cantidad: linea.cantidad }] : [];
  }), [lineas, todosProductos]);
  return {
    items, cantidad: lineas.reduce((sum, item) => sum + item.cantidad, 0), total: items.reduce((sum, item) => sum + item.cantidad * item.precio, 0),
    agregar(id: string, cantidad: number) {
      const prod = todosProductos.find(p => p.id === id);
      if (!prod || !Number.isSafeInteger(cantidad) || cantidad < 1 || cantidad > 999) return false;
      const actual = interpretar(leer()); const existe = actual.find(p => p.id === id);
      const limite = stock(id);
      if (limite !== null && (existe?.cantidad ?? 0) + cantidad > limite) return false;
      if (existe) { if (existe.cantidad + cantidad > 999) return false; existe.cantidad += cantidad; } else {
        actual.push({
          id, cantidad, formatoId: prod.formatoId, nombre: prod.nombre,
          presentacion: prod.presentacion, precio: prod.precio, imagen: prod.imagen, categoria: prod.categoria,
        });
      }
      return guardar(actual);
    },
    cambiar(id: string, cantidad: number) {
      if (!Number.isSafeInteger(cantidad)) return false;
      return guardar(interpretar(leer()).flatMap(p => p.id !== id ? [p] : cantidad > 0 ? [{ ...p, cantidad: Math.min(cantidad, 999) }] : []));
    },
    vaciar: () => guardar([]),
  };
}
