import { cerrarSesion, leerSesion } from "@/lib/sesion";

export async function GET() {
  return Response.json({ sesion: await leerSesion() }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  await cerrarSesion();
  return Response.json({ cerrado: true });
}
