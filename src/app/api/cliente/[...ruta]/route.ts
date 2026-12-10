import { rutaClientePermitida } from "@/lib/contrato-cliente";
import { cerrarSesion, encabezadosActor, leerSesion } from "@/lib/sesion";

export const maxDuration = 60;

// Parámetros de consulta permitidos para el portal del cliente.
const filtros = [
  "pagina",
  "tamano",
  "estado",
  "desde",
  "hasta",
  "vigentes",
  "productoId",
  "formatoId",
  "cantidad",
  "zonaId",
  "modalidad",
];

async function atender(request: Request, context: { params: Promise<{ ruta: string[] }> }) {
  const ruta = (await context.params).ruta.join("/");
  if (!rutaClientePermitida(request.method, ruta)) {
    return Response.json({ mensaje: "Operación no disponible." }, { status: 404 });
  }
  const origin = request.headers.get("origin");
  if (request.method !== "GET" && origin && origin !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }
  const sesion = await leerSesion();
  if (!sesion || sesion.tipo !== "cliente") {
    return Response.json({ mensaje: "Inicia sesión con una cuenta de cliente." }, { status: 401 });
  }
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    return Response.json({ mensaje: "La conexión con el servidor no está configurada." }, { status: 503 });
  }

  try {
    const destino = new URL(`/api/${ruta}`, base);
    const query = new URL(request.url).searchParams;
    for (const clave of filtros) {
      if (query.has(clave)) destino.searchParams.set(clave, query.get(clave)!);
    }

    let cuerpo: unknown;
    if (request.method !== "GET" && request.method !== "DELETE") {
      const texto = await request.text();
      if (texto) {
        try {
          cuerpo = JSON.parse(texto);
        } catch {
          return Response.json({ mensaje: "Revisa los datos enviados." }, { status: 400 });
        }
      }
    }

    const esStream = ruta.endsWith("/stream");
    const inicio = Date.now();
    const respuesta = await fetch(destino, {
      method: request.method,
      headers: encabezadosActor(sesion, { "Content-Type": "application/json" }),
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      cache: "no-store",
      signal: esStream ? request.signal : AbortSignal.timeout(55000),
    });

    const tipo = respuesta.headers.get("content-type") ?? "";
    if (respuesta.ok && !tipo.includes("json")) {
      return new Response(respuesta.body, {
        headers: {
          "Content-Type": tipo,
          ...(esStream
            ? { "Cache-Control": "no-cache", "X-Accel-Buffering": "no" }
            : { "Content-Disposition": respuesta.headers.get("content-disposition") ?? "inline", "Cache-Control": "no-store" }),
        },
      });
    }

    const datos = await respuesta.json().catch(() => ({}));
    if (respuesta.status === 401) await cerrarSesion();
    if (!respuesta.ok) {
      return Response.json(
        { mensaje: datos.detail || datos.mensaje || "El servidor rechazó la operación.", code: datos.code, errors: datos.errors },
        { status: respuesta.status },
      );
    }
    return Response.json(datos, {
      status: respuesta.status,
      headers: { "Cache-Control": "no-store", "Server-Timing": `render;dur=${Date.now() - inicio}` },
    });
  } catch {
    return Response.json(
      {
        mensaje:
          request.method === "GET"
            ? "No se pudo consultar el servidor. Puedes volver a intentar."
            : "No se pudo confirmar la operación. Verifica tus pedidos antes de repetirla.",
      },
      { status: 502 },
    );
  }
}

export const GET = atender;
export const POST = atender;
export const PUT = atender;
export const PATCH = atender;
export const DELETE = atender;
