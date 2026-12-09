import { cerrarSesion, consultarContextoAuth, encabezadosApi, leerSesion } from "@/lib/sesion";

export async function GET(request: Request) {
  const sesion = await leerSesion();
  const ligera = new URL(request.url).searchParams.get("ligera") === "1";

  // La cabecera de la tienda solo necesita identidad básica (nombre/tipo) desde la cookie cifrada,
  // evitando bloquear cada cambio de ventana con un viaje de red a Render.
  if (sesion && !ligera) {
    try {
      const contexto = await consultarContextoAuth(sesion, false);
      sesion.permisos = Array.isArray(contexto.permisos) ? contexto.permisos.map((p: string | { codigo: string }) => typeof p === "string" ? p : p.codigo) : [];
      sesion.roles = Array.isArray(contexto.roles) ? contexto.roles.map((r: string | { nombre: string }) => typeof r === "string" ? r : r.nombre) : [];
    }
    catch (e) {
      if (e && typeof e === "object" && "estado" in e && (e.estado === 401 || e.estado === 403)) {
        await cerrarSesion();
        return Response.json({ sesion: null }, { headers: { "Cache-Control": "no-store" } });
      }
      return Response.json({ sesion: null, mensaje: "No se pudo verificar la sesión." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }
  return Response.json({ sesion }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const sesion = await leerSesion();
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (sesion && base) {
    // Intenta notificar el cierre al backend si expone /api/auth/logout, sin bloquear la salida local.
    await fetch(new URL("/api/auth/logout", base), {
      method: "POST",
      headers: encabezadosApi({ [sesion.tipo === "empleado" ? "X-Empleado-Id" : "X-Cliente-Id"]: String(sesion.id) }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});
  }
  await cerrarSesion();
  return Response.json({ cerrado: true });
}
