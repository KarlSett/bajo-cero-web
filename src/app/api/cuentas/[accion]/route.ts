import { guardarSesion, type Sesion } from "@/lib/sesion";

export const maxDuration = 60;

const rutas = {
  login: "/api/auth/login",
  registro: "/api/clientes/autorregistro",
} as const;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ accion: string }> },
) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const { accion } = await params;
  if (accion !== "login" && accion !== "registro") {
    return new Response(null, { status: 404 });
  }

  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    return Response.json({ mensaje: "Falta configurar la URL de BajoCero." }, { status: 503 });
  }

  try {
    const cuerpo = await request.json().catch(() => null);
    if (!cuerpo || typeof cuerpo !== "object") return Response.json({ mensaje: "Revisa los datos del formulario." }, { status: 400 });
    if (accion === "login" && cuerpo.tipo !== "cliente" && cuerpo.tipo !== "empleado") return Response.json({ mensaje: "Selecciona el tipo de acceso." }, { status: 400 });
    const respuesta = await fetch(new URL(rutas[accion], base), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      cache: "no-store",
      signal: AbortSignal.timeout(55000),
    });
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) return Response.json({ mensaje: datos.detail || datos.mensaje || "No se pudo completar la solicitud.", errors: datos.errors }, { status: respuesta.status });
    if (accion === "login") {
      const tipo = datos.tipo;
      const id = Number(tipo === "empleado" ? datos.empleado?.empleadoId : datos.cliente?.clienteId);
      if ((tipo !== "empleado" && tipo !== "cliente") || tipo !== cuerpo.tipo || !Number.isSafeInteger(id) || id <= 0) {
        return Response.json({ mensaje: "El servidor no devolvió un perfil válido para iniciar sesión." }, { status: 502 });
      }
      const nombres = (lista: unknown, campo: string): string[] => Array.isArray(lista) ? lista.flatMap((item) => typeof item === "string" ? [item] : item && typeof item[campo] === "string" ? [item[campo]] : []) : [];
      const sesion: Sesion = { tipo, id, usuario: String(datos.usuario || cuerpo.usuario), nombre: String(datos.nombre || datos.usuario || cuerpo.usuario), roles: nombres(datos.roles, "nombre"), permisos: nombres(datos.permisos, "codigo") };
      if (tipo === "cliente") sesion.cliente = {
        tipo: String(datos.cliente.tipo || ""), razonSocial: String(datos.cliente.razonSocial || sesion.nombre),
        ci: String(datos.cliente.ci || ""), nit: String(datos.cliente.nit || ""),
        telefono: String(datos.cliente.telefono || datos.cliente.contacto?.telefono || ""), correo: String(datos.cliente.correo || datos.cliente.contacto?.correo || ""),
      };
      await guardarSesion(sesion);
      return Response.json({ aceptado: true, destino: tipo === "empleado" ? "/panel" : "/" });
    }
    return Response.json({ aceptado: true });
  } catch {
    return Response.json({ mensaje: "No se pudo obtener respuesta del servidor." }, { status: 502 });
  }
}
