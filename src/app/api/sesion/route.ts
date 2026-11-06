import { cerrarSesion, consultarApi, leerSesion } from "@/lib/sesion";

export async function GET() {
  const sesion = await leerSesion();
  if (sesion) {
    try {
      const contexto = await consultarApi("/api/auth/contexto", sesion);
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
  await cerrarSesion();
  return Response.json({ cerrado: true });
}
