"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { leerEstado, suscribir } from "@/negocio/almacen";
import { promocionVigente } from "@/negocio/comercial";
import { disponible } from "@/negocio/inventario";
import type { Estado, Promocion } from "@/negocio/tipos";
import { productos as oficiales, type Producto } from "./datos";

const CLAVE = "bajocero-demo-cliente";
const EVENTO = "bajocero-demo-cliente";

export type FormatoCatalogoApi = {
  formatoId: number;
  nombre: string;
  unidadesPorPaquete: number;
  pesoPaquete?: number;
  precio?: number;
  precioPaquete?: number;
  disponible: number;
};

export type PromocionCatalogoApi = {
  promocionId: number;
  nombre: string;
  descripcion?: string;
  tipoDescuento?: string;
  valorDescuento?: number;
  condiciones?: string;
};

export type ProductoCatalogoApi = {
  productoId: number;
  nombre: string;
  descripcion?: string | null;
  categoria?: string | null;
  presentacion?: string | null;
  unidadVenta?: string | null;
  pesoUnitario?: number;
  precio: number;
  imagenUrl?: string | null;
  formatos?: FormatoCatalogoApi[];
  promociones?: PromocionCatalogoApi[];
};

export type ProductoTienda = Producto & {
  formatoId?: number;
  productoApiId?: number;
  disponible?: number;
  esCatalogoApi?: boolean;
};

function escuchar(avisar: () => void) {
  window.addEventListener("storage", avisar);
  window.addEventListener(EVENTO, avisar);
  return () => {
    window.removeEventListener("storage", avisar);
    window.removeEventListener(EVENTO, avisar);
  };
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

const imagenPorCategoria = (categoria: string) => {
  const c = categoria.toLowerCase();
  if (c.includes("sabor")) return "/catalogo-oficial/saborizada.webp";
  if (c.includes("hielo")) return "/catalogo-oficial/hielo-15.webp";
  if (c.includes("pulpa") || c.includes("helado")) return "/catalogo-oficial/pulpa-frutilla.webp";
  if (c.includes("equipo") || c.includes("dispens")) return "/catalogo-oficial/equipo-agua.webp";
  return "/catalogo-oficial/botellon-20l.webp";
};

function mapearCatalogoApi(lista: ProductoCatalogoApi[]): { productos: ProductoTienda[]; promociones: Promocion[] } {
  const productos: ProductoTienda[] = [];
  const promosMapa = new Map<number, Promocion>();

  for (const prod of lista) {
    const categoria = prod.categoria?.trim() || "Productos";
    const imagen = prod.imagenUrl?.trim() || imagenPorCategoria(categoria);
    const formatos = Array.isArray(prod.formatos) ? prod.formatos : [];
    const promos = Array.isArray(prod.promociones) ? prod.promociones : [];

    for (const fmt of formatos) {
      const id = `fmt-${fmt.formatoId}`;
      const precio = Number(fmt.precio ?? fmt.precioPaquete ?? prod.precio ?? 0);
      const presentacion = [prod.presentacion, fmt.nombre].filter(Boolean).join(" · ") || fmt.nombre;
      productos.push({
        id,
        nombre: prod.nombre,
        categoria,
        presentacion,
        precio,
        imagen,
        descripcion: prod.descripcion?.trim() || `${prod.nombre} (${fmt.nombre}, ${fmt.unidadesPorPaquete} u.)`,
        pagina: 1,
        etiqueta: promos.length > 0 ? "PROMOCIÓN" : fmt.unidadesPorPaquete > 1 ? `PACK DE ${fmt.unidadesPorPaquete}` : undefined,
        formatoId: fmt.formatoId,
        productoApiId: prod.productoId,
        disponible: Number(fmt.disponible ?? 0),
        esCatalogoApi: true,
      });

      for (const pr of promos) {
        const existente = promosMapa.get(pr.promocionId);
        if (existente) {
          if (!existente.productos.includes(id)) existente.productos.push(id);
        } else {
          promosMapa.set(pr.promocionId, {
            id: pr.promocionId,
            nombre: pr.nombre,
            descripcion: pr.descripcion || pr.condiciones || "",
            tipo: pr.tipoDescuento === "monto" ? "monto" : "porcentaje",
            valor: Number(pr.valorDescuento ?? 0),
            productos: [id],
            cantidadMinima: 1,
            inicio: "",
            fin: "",
            combinable: false,
            estado: "activo",
          });
        }
      }
    }
  }

  return { productos, promociones: Array.from(promosMapa.values()) };
}

let cacheCatalogoApi: { productos: ProductoTienda[]; promociones: Promocion[] } | null = null;
let promesaCatalogoApi: Promise<{ productos: ProductoTienda[]; promociones: Promocion[] }> | null = null;

async function cargarCatalogoApi(forzar = false) {
  if (!forzar && cacheCatalogoApi) return cacheCatalogoApi;
  if (!forzar && promesaCatalogoApi) return promesaCatalogoApi;
  promesaCatalogoApi = fetch(forzar ? "/api/catalogo?fresco=1" : "/api/catalogo", forzar ? { cache: "no-store" } : undefined)
    .then(async (r) => {
      if (!r.ok) throw new Error("No se pudo consultar el catálogo en el servidor.");
      const datos = await r.json();
      const lista: ProductoCatalogoApi[] = Array.isArray(datos)
        ? datos
        : Array.isArray(datos?.value)
          ? datos.value
          : Array.isArray(datos?.items)
            ? datos.items
            : [];
      const mapeado = mapearCatalogoApi(lista);
      cacheCatalogoApi = mapeado;
      return mapeado;
    })
    .finally(() => {
      promesaCatalogoApi = null;
    });
  return promesaCatalogoApi;
}

/**
 * Modo normal: consulta precios y stock desde Render (GET /api/pedidos/catalogo) con respaldo del catálogo oficial.
 * Modo demostración: productos, stock y promociones del panel de prueba.
 */
export function useCatalogo() {
  const clienteId = useClienteDemo();
  const demo = clienteId > 0;
  const estado = useSyncExternalStore<Estado | null>(demo ? suscribir : sinSuscripcion, demo ? leerEstado : sinEstado, sinEstado);
  const [remoto, setRemoto] = useState<{ productos: ProductoTienda[]; promociones: Promocion[] } | null>(() => cacheCatalogoApi);
  const [cargando, setCargando] = useState(() => !demo && !cacheCatalogoApi);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (demo) return;
    let activo = true;
    cargarCatalogoApi(version > 0)
      .then((datos) => {
        if (!activo) return;
        setRemoto(datos);
        setError("");
        setCargando(false);
      })
      .catch((e) => {
        if (!activo) return;
        setError(e instanceof Error ? e.message : "No se pudo cargar el catálogo.");
        setCargando(false);
      });
    return () => { activo = false; };
  }, [demo, version]);

  return useMemo(() => {
    if (estado) {
      const productosDemo: ProductoTienda[] = estado.productos.filter(p => p.estado === "activo");
      const promocionesDemo: Promocion[] = estado.promociones.filter(p => promocionVigente(p));
      return {
        demo: true,
        cargando: false,
        error: "",
        usandoRespaldo: false,
        productos: productosDemo,
        todosProductos: productosDemo,
        promociones: promocionesDemo,
        stock: (id: string) => disponible(estado, id),
        recargar: () => {},
      };
    }

    const reales = remoto?.productos ?? [];
    const hayReales = reales.length > 0;
    const productosCatalogo: ProductoTienda[] = hayReales ? reales : oficiales;
    const todosProductos: ProductoTienda[] = hayReales ? [...reales, ...oficiales] : oficiales;
    const stockMap = new Map(reales.map((p) => [p.id, p.disponible ?? 0]));

    return {
      demo: false,
      cargando,
      error,
      usandoRespaldo: !cargando && !hayReales,
      productos: productosCatalogo,
      todosProductos,
      promociones: remoto?.promociones ?? [],
      stock: (id: string) => (stockMap.has(id) ? (stockMap.get(id) ?? 0) : null),
      recargar: () => {
        cacheCatalogoApi = null;
        setCargando(true);
        setVersion((v) => v + 1);
      },
    };
  }, [estado, remoto, cargando, error]);
}
