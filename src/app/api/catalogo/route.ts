import { encabezadosApi } from "@/lib/sesion";

export const maxDuration = 30;

export async function GET(request: Request) {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    return Response.json({ mensaje: "La conexión con el servidor no está configurada." }, { status: 503 });
  }
  try {
    const destino = new URL("/api/pedidos/catalogo", base);
    const query = new URL(request.url).searchParams;
    for (const clave of ["texto", "categoria", "disponibles"]) {
      if (query.has(clave) && query.get(clave)) destino.searchParams.set(clave, query.get(clave)!);
    }
    const respuesta = await fetch(destino, {
      headers: encabezadosApi(),
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
      return Response.json(
        { mensaje: datos.detail || datos.mensaje || "No se pudo consultar el catálogo." },
        { status: respuesta.status },
      );
    }
    return Response.json(datos, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ mensaje: "No se pudo consultar el catálogo en el servidor." }, { status: 502 });
  }
}
