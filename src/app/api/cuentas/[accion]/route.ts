const rutas = {
  login: "/api/auth/login",
  registro: "/api/clientes/autorregistro",
} as const;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ accion: string }> },
) {
  const { accion } = await params;
  if (accion !== "login" && accion !== "registro") {
    return new Response(null, { status: 404 });
  }

  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    return Response.json({ mensaje: "Falta configurar la URL de BajoCero." }, { status: 503 });
  }

  try {
    const respuesta = await fetch(new URL(rutas[accion], base), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
      cache: "no-store",
      signal: AbortSignal.timeout(90000),
    });
    return Response.json({ aceptado: respuesta.ok }, { status: respuesta.ok ? 200 : respuesta.status });
  } catch {
    return Response.json({ mensaje: "No se pudo obtener respuesta del servidor." }, { status: 502 });
  }
}
