import { cerrarSesion, consultarApi, encabezadosApi, leerSesion } from "@/lib/sesion";

export const maxDuration = 60;

// Solo se exponen las operaciones del contrato de personal de Render.
function permisoOperacion(metodo: string, ruta: string): string | null {
  if (metodo === "GET") {
    if (/^empleados(?:\/\d+(?:\/roles)?)?$/.test(ruta)) return "empleados.leer";
    if (/^roles(?:\/\d+)?$/.test(ruta) || ruta === "permisos") return "roles.leer";
    if (/^clientes(?:\/\d+)?$/.test(ruta)) return "clientes.leer";
    if (/^clientes\/\d+\/historial(?:\/(?:compras|pedidos))?$/.test(ruta)) return "clientes.historial.leer";
  }
  if (metodo === "POST") {
    if (ruta === "empleados") return "empleados.crear";
    if (ruta === "roles") return "roles.crear";
    if (/^empleados\/\d+\/(?:desactivar|reactivar)$/.test(ruta)) return "empleados.desactivar";
    if (/^empleados\/\d+\/roles$/.test(ruta)) return "roles.asignar";
  }
  if (metodo === "PUT") {
    if (/^roles\/\d+(?:\/permisos)?$/.test(ruta)) return "roles.actualizar";
    if (/^empleados\/\d+\/roles\/\d+$/.test(ruta)) return "roles.asignar";
  }
  return null;
}

async function atender(request: Request, context: { params: Promise<{ ruta: string[] }> }) {
  const ruta = (await context.params).ruta.join("/");
  const permiso = permisoOperacion(request.method, ruta);
  if (!permiso) return Response.json({ mensaje: "Operación no disponible." }, { status: 404 });
  const origin = request.headers.get("origin");
  if (request.method !== "GET" && origin && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const sesion = await leerSesion();
  if (!sesion || sesion.tipo !== "empleado") return Response.json({ mensaje: "Inicia sesión con una cuenta del personal." }, { status: 401 });
  const cancelacion = new AbortController();
  try {
    const base = process.env.NEXT_PUBLIC_API_URL;
    if (!base) throw new Error("La conexión no está configurada.");
    const destino = new URL(`/api/${ruta}`, base);
    const query = new URL(request.url).searchParams;
    for (const clave of ["texto", "estado", "tipo", "pagina", "tamano", "desde", "hasta"]) if (query.has(clave)) destino.searchParams.set(clave, query.get(clave)!);
    const inicio = Date.now();
    const opciones = { headers: encabezadosApi({ "Content-Type": "application/json", "X-Empleado-Id": String(sesion.id) }), cache: "no-store" as const, signal: AbortSignal.any([cancelacion.signal, AbortSignal.timeout(55000)]) };
    // Las lecturas se preparan en paralelo; no se entregan sin validar ambos resultados.
    // Las escrituras conservan la autorización previa, antes de contactar su endpoint.
    const [contexto, lectura] = request.method === "GET"
      ? await Promise.all([consultarApi("/api/auth/contexto", sesion), fetch(destino, opciones)])
      : [await consultarApi("/api/auth/contexto", sesion), null];
    const permisos: string[] = Array.isArray(contexto.permisos) ? contexto.permisos.map((p: string | { codigo: string }) => typeof p === "string" ? p : p.codigo) : [];
    if (!permisos.includes(permiso)) return Response.json({ mensaje: "Tu cuenta no tiene permiso para realizar esta operación." }, { status: 403 });
    let cuerpo: unknown;
    if (request.method !== "GET") {
      cuerpo = await request.json().catch(() => undefined);
      if (cuerpo === undefined && !ruta.endsWith("/reactivar")) return Response.json({ mensaje: "Revisa los datos enviados." }, { status: 400 });
    }
    const respuesta = lectura || await fetch(destino, { ...opciones, method: request.method, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    const datos = await respuesta.json().catch(() => ({}));
    if (respuesta.status === 401) await cerrarSesion();
    if (!respuesta.ok) return Response.json({ mensaje: datos.detail || datos.mensaje || "El servidor rechazó la operación.", errors: datos.errors }, { status: respuesta.status });
    return Response.json(datos, { headers: { "Cache-Control": "no-store", "Server-Timing": `render;dur=${Date.now() - inicio}` } });
  } catch (e) {
    const estado = e && typeof e === "object" && "estado" in e ? Number(e.estado) : 502;
    if (estado === 401) await cerrarSesion();
    return Response.json({ mensaje: estado === 401 ? "Tu sesión ya no es válida. Vuelve a iniciar sesión." : request.method === "GET" ? "No se pudo consultar Render. Puedes volver a intentar." : "No se pudo confirmar el cambio. Actualiza la lista antes de repetirlo." }, { status: estado === 401 || estado === 403 ? estado : 502 });
  } finally { cancelacion.abort(); }
}
export const GET = atender;
export const POST = atender;
export const PUT = atender;
