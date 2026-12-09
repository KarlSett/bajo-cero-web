import { obtenerConCache } from "@/lib/cache-servidor";
import { encabezadosApi } from "@/lib/sesion";

export const maxDuration = 30;

const CACHE_PUBLICA = "public, max-age=30, s-maxage=60, stale-while-revalidate=300";

type PromoCatalogo = {
  promocionId: number;
  nombre: string;
  descripcion?: string;
  tipoDescuento?: string;
  valorDescuento?: number;
  condiciones?: string;
};

type ProductoCatalogo = {
  productoId: number;
  nombre: string;
  promociones?: PromoCatalogo[];
};

export async function GET(request: Request) {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    return Response.json({ mensaje: "La conexión con el servidor no está configurada." }, { status: 503 });
  }

  const inicio = Date.now();
  const query = new URL(request.url).searchParams;
  const tieneFiltrosAplicables = query.has("productoId") || query.has("formatoId");

  try {
    if (tieneFiltrosAplicables) {
      const destino = new URL("/api/promociones/aplicables", base);
      for (const clave of ["productoId", "formatoId", "cantidad", "vigentes"]) {
        if (query.has(clave) && query.get(clave)) destino.searchParams.set(clave, query.get(clave)!);
      }
      const res = await fetch(destino, {
        headers: encabezadosApi(),
        cache: "no-store",
        signal: AbortSignal.timeout(25000),
      });
      if (res.ok) {
        const datos = await res.json().catch(() => ({}));
        return Response.json(datos, {
          headers: { "Cache-Control": "no-store", "Server-Timing": `promos;dur=${Date.now() - inicio}` },
        });
      }
    }

    const { valor, origen } = await obtenerConCache(
      "promociones:publicas",
      async () => {
        const respuesta = await fetch(new URL("/api/pedidos/catalogo", base), {
          headers: encabezadosApi(),
          cache: "no-store",
          signal: AbortSignal.timeout(25000),
        });
        const datos = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) {
          throw Object.assign(
            new Error(datos.detail || datos.mensaje || "No se pudieron consultar las promociones."),
            { estado: respuesta.status },
          );
        }

        const lista: ProductoCatalogo[] = Array.isArray(datos)
          ? datos
          : Array.isArray(datos?.items)
            ? datos.items
            : Array.isArray(datos?.value)
              ? datos.value
              : [];

        const mapa = new Map<number, PromoCatalogo & { productos: { productoId: number; nombre: string }[] }>();
        for (const prod of lista) {
          for (const promo of Array.isArray(prod.promociones) ? prod.promociones : []) {
            const existente = mapa.get(promo.promocionId);
            if (existente) {
              existente.productos.push({ productoId: prod.productoId, nombre: prod.nombre });
            } else {
              mapa.set(promo.promocionId, {
                ...promo,
                productos: [{ productoId: prod.productoId, nombre: prod.nombre }],
              });
            }
          }
        }
        return { items: Array.from(mapa.values()) };
      },
      { ttlMs: 60_000, staleMs: 300_000 },
    );

    return Response.json(valor, {
      headers: {
        "Cache-Control": CACHE_PUBLICA,
        "Server-Timing": `promos;desc="${origen}";dur=${Date.now() - inicio}`,
      },
    });
  } catch (e) {
    const estado = e && typeof e === "object" && "estado" in e ? Number(e.estado) : 502;
    const mensaje = e instanceof Error ? e.message : "No se pudieron consultar las promociones en el servidor.";
    return Response.json({ mensaje }, { status: estado >= 400 && estado < 600 ? estado : 502 });
  }
}
