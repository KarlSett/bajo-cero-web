import { obtenerConCache } from "@/lib/cache-servidor";
import { encabezadosApi } from "@/lib/sesion";

export const maxDuration = 30;

const CACHE_PUBLICA = "public, max-age=30, s-maxage=60, stale-while-revalidate=300";

export async function GET(request: Request) {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    return Response.json({ mensaje: "La conexión con el servidor no está configurada." }, { status: 503 });
  }
  const inicio = Date.now();
  const destino = new URL("/api/pedidos/catalogo", base);
  const query = new URL(request.url).searchParams;
  for (const clave of ["texto", "categoria", "disponibles"]) {
    if (query.has(clave) && query.get(clave)) destino.searchParams.set(clave, query.get(clave)!);
  }
  const forzar = query.get("fresco") === "1";

  try {
    const { valor, origen } = await obtenerConCache(
      `catalogo:${destino.searchParams.toString()}`,
      async () => {
        const respuesta = await fetch(destino, {
          headers: encabezadosApi(),
          cache: "no-store",
          signal: AbortSignal.timeout(25000),
        });
        const datos = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) {
          throw Object.assign(
            new Error(datos.detail || datos.mensaje || "No se pudo consultar el catálogo."),
            { estado: respuesta.status },
          );
        }
        return datos;
      },
      { ttlMs: 60_000, staleMs: 300_000, forzar },
    );

    return Response.json(valor, {
      headers: {
        "Cache-Control": forzar ? "no-store" : CACHE_PUBLICA,
        "Server-Timing": `catalogo;desc="${origen}";dur=${Date.now() - inicio}`,
      },
    });
  } catch (e) {
    const estado = e && typeof e === "object" && "estado" in e ? Number(e.estado) : 502;
    const mensaje = e instanceof Error ? e.message : "No se pudo consultar el catálogo en el servidor.";
    return Response.json({ mensaje }, { status: estado >= 400 && estado < 600 ? estado : 502 });
  }
}
