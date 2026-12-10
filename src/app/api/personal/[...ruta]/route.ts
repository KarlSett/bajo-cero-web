import { invalidarCachePrefijo } from "@/lib/cache-servidor";
import { permisoDe } from "@/lib/contrato-api";
import { cerrarSesion, consultarContextoAuth, encabezadosActor, invalidarContextoAuth, leerSesion } from "@/lib/sesion";

export const maxDuration = 60;

// Filtros que acepta la API. Cualquier otro parámetro se descarta.
const filtros = ["texto", "estado", "tipo", "tipos", "pagina", "tamano", "desde", "hasta", "dias", "limite", "ordenarPor", "rolId",
  "categoria", "soloDisponibles", "disponibles", "bajoMinimo", "vencidos", "proximosAVencer", "vigentes", "estadoPago", "cantidad",
  "proveedorId", "productoId", "insumoId", "loteId", "formatoId", "almacenamientoId", "clienteId", "empleadoId", "pedidoId",
  "entidad", "operacion"];

async function atender(request: Request, context: { params: Promise<{ ruta: string[] }> }) {
  const ruta = (await context.params).ruta.join("/");
  // Solo se exponen las operaciones del contrato de la API (src/lib/contrato-api.ts).
  const permiso = permisoDe(request.method, ruta);
  if (permiso === undefined) return Response.json({ mensaje: "Operación no disponible." }, { status: 404 });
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
    for (const clave of filtros) if (query.has(clave)) destino.searchParams.set(clave, query.get(clave)!);
    const inicio = Date.now();
    const opciones = { headers: encabezadosActor(sesion, { "Content-Type": "application/json" }), cache: "no-store" as const, signal: AbortSignal.any([cancelacion.signal, AbortSignal.timeout(55000)]) };
    // Las lecturas se preparan en paralelo y reutilizan el contexto reciente (10 s) deduplicando solicitudes concurrentes.
    // Las escrituras SIEMPRE validan permisos en vivo en Render antes de contactar su endpoint.
    const [contexto, lectura] = request.method === "GET"
      ? await Promise.all([consultarContextoAuth(sesion, false), fetch(destino, opciones)])
      : [await consultarContextoAuth(sesion, true), null];
    const permisos: string[] = Array.isArray(contexto.permisos) ? contexto.permisos.map((p: string | { codigo: string }) => typeof p === "string" ? p : p.codigo) : [];
    const autorizado = !permiso || (typeof permiso === "string" ? permisos.includes(permiso) : permiso.some(p => permisos.includes(p)));
    if (!autorizado) return Response.json({ mensaje: "Tu cuenta no tiene permiso para realizar esta operación." }, { status: 403 });
    let cuerpo: unknown;
    if (request.method !== "GET") {
      invalidarContextoAuth(sesion);
      // Algunas acciones (iniciar, reactivar, retiro…) no llevan cuerpo.
      const texto = await request.text();
      if (texto) { try { cuerpo = JSON.parse(texto); } catch { return Response.json({ mensaje: "Revisa los datos enviados." }, { status: 400 }); } }
    }
    const respuesta = lectura || await fetch(destino, { ...opciones, method: request.method, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    // Los archivos exportados (Excel o PDF) se entregan tal como llegan.
    const tipo = respuesta.headers.get("content-type") ?? "";
    if (respuesta.ok && !tipo.includes("json")) return new Response(respuesta.body, { headers: {
      "Content-Type": tipo, "Content-Disposition": respuesta.headers.get("content-disposition") ?? "attachment", "Cache-Control": "no-store" } });
    const datos = await respuesta.json().catch(() => ({}));
    if (respuesta.status === 401) await cerrarSesion();
    if (!respuesta.ok) return Response.json({ mensaje: datos.detail || datos.mensaje || "El servidor rechazó la operación.", errors: datos.errors }, { status: respuesta.status });
    if (request.method !== "GET") {
      if (/^(productos|promociones|inventario|produccion)(\/|$)/.test(ruta)) invalidarCachePrefijo("catalogo:");
      if (/^promociones(\/|$)/.test(ruta)) invalidarCachePrefijo("promociones:");
    }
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
export const PATCH = atender;
export const DELETE = atender;
