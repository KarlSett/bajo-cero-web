import { cerrarSesion, encabezadosActor, leerSesion } from "@/lib/sesion";

export const maxDuration = 60;

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }
  const sesion = await leerSesion();
  if (!sesion) {
    return Response.json({ mensaje: "Inicia sesión para subir archivos." }, { status: 401 });
  }
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    return Response.json({ mensaje: "La conexión con el servidor no está configurada." }, { status: 503 });
  }

  try {
    const form = await request.formData();
    const archivo = form.get("archivo");
    if (!(archivo instanceof File)) {
      return Response.json({ mensaje: "Adjunta un archivo válido." }, { status: 400 });
    }
    if (archivo.size > 5 * 1024 * 1024) {
      return Response.json({ mensaje: "El archivo supera el límite máximo de 5 MB." }, { status: 400 });
    }

    const envio = new FormData();
    envio.append("archivo", archivo, archivo.name);
    const categoria = form.get("categoria");
    if (typeof categoria === "string" && categoria.trim()) {
      envio.append("categoria", categoria.trim());
    }

    const respuesta = await fetch(new URL("/api/archivos", base), {
      method: "POST",
      headers: encabezadosActor(sesion),
      body: envio,
      cache: "no-store",
      signal: AbortSignal.timeout(55000),
    });

    const datos = await respuesta.json().catch(() => ({}));
    if (respuesta.status === 401) await cerrarSesion();
    if (!respuesta.ok) {
      return Response.json(
        { mensaje: datos.detail || datos.mensaje || "No se pudo subir el archivo.", errors: datos.errors },
        { status: respuesta.status },
      );
    }
    return Response.json(datos, { status: respuesta.status, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ mensaje: "No se pudo subir el archivo al servidor." }, { status: 502 });
  }
}
