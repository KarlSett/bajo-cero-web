import { encabezadosApi, guardarSesion, leerSesion, type Sesion } from "@/lib/sesion";

export const maxDuration = 60;

const rutas = {
  login: "/api/auth/login",
  registro: "/api/clientes/autorregistro",
  recuperar: "/api/auth/recuperar-contrasena",
  "cambiar-contrasena": "/api/auth/cambiar-contrasena",
} as const;

type AccionCuenta = keyof typeof rutas;

export async function GET(_request: Request, { params }: { params: Promise<{ accion: string }> }) {
  if ((await params).accion !== "estado") return new Response(null, { status: 404 });
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) return Response.json({ mensaje: "Falta configurar NEXT_PUBLIC_API_URL en esta web." }, { status: 503 });
  try {
    const inicio = Date.now();
    const respuesta = await fetch(new URL("/api/salud", base), { cache: "no-store", signal: AbortSignal.timeout(45000) });
    if (!respuesta.ok) return Response.json({ mensaje: "El servicio de cuentas no está disponible. Intenta nuevamente en unos momentos." }, { status: 503 });
    return Response.json({ disponible: true }, { headers: { "Cache-Control": "no-store", "Server-Timing": `api;dur=${Date.now() - inicio}` } });
  } catch {
    return Response.json({ mensaje: "El servidor de cuentas todavía no responde. Tus datos no se han enviado; espera un momento y vuelve a intentar." }, { status: 503 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ accion: string }> },
) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return Response.json({ mensaje: "La web rechazó el origen de la solicitud. Actualiza la página y vuelve a intentar." }, { status: 403 });
  const { accion } = await params;
  if (!(accion in rutas)) {
    return new Response(null, { status: 404 });
  }
  const claveAccion = accion as AccionCuenta;

  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    return Response.json({ mensaje: "Falta configurar la URL de BajoCero." }, { status: 503 });
  }

  try {
    const cuerpo = await request.json().catch(() => null);
    if (!cuerpo || typeof cuerpo !== "object") return Response.json({ mensaje: "Revisa los datos del formulario." }, { status: 400 });
    if (claveAccion === "login" && cuerpo.tipo !== "cliente" && cuerpo.tipo !== "empleado") return Response.json({ mensaje: "Selecciona el tipo de acceso." }, { status: 400 });
    const encabezadosExtra: Record<string, string> = { "Content-Type": "application/json" };
    if (claveAccion === "cambiar-contrasena") {
      const sesionActual = await leerSesion();
      if (!sesionActual) return Response.json({ mensaje: "Inicia sesión para cambiar tu contraseña." }, { status: 401 });
      encabezadosExtra[sesionActual.tipo === "empleado" ? "X-Empleado-Id" : "X-Cliente-Id"] = String(sesionActual.id);
    }
    const inicio = Date.now();
    let respuesta: Response;
    try { respuesta = await fetch(new URL(rutas[claveAccion], base), {
      method: "POST",
      headers: encabezadosApi(encabezadosExtra),
      body: JSON.stringify(cuerpo),
      cache: "no-store",
      signal: AbortSignal.timeout(55000),
    }); } catch (e) {
      const tiempo = e !== null && typeof e === "object" && "name" in e && ["TimeoutError", "AbortError"].includes(String(e.name));
      return Response.json({ mensaje: accion === "registro"
        ? tiempo ? "El servidor tardó demasiado en confirmar el registro. La cuenta podría haberse creado: prueba iniciar sesión antes de repetir el registro." : "Se perdió la conexión con el servicio de cuentas. No se pudo confirmar el registro; prueba iniciar sesión antes de enviarlo otra vez."
        : tiempo ? "El servidor tardó demasiado en validar el acceso. Espera un momento e intenta nuevamente." : "No se pudo conectar con el servicio de cuentas. Intenta nuevamente en unos momentos.", codigo: tiempo ? "tiempo_agotado" : "conexion_api", confirmacionPendiente: accion === "registro" }, { status: tiempo ? 504 : 502 });
    }
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) return Response.json({ mensaje: datos.detail || datos.mensaje || "No se pudo completar la solicitud.", errors: datos.errors }, { status: respuesta.status });
    if (accion === "login") {
      const tipo = datos.tipo;
      const id = Number(tipo === "empleado" ? datos.empleado?.empleadoId : datos.cliente?.clienteId);
      if ((tipo !== "empleado" && tipo !== "cliente") || tipo !== cuerpo.tipo || !Number.isSafeInteger(id) || id <= 0) {
        return Response.json({ mensaje: "El servidor no devolvió un perfil válido para iniciar sesión." }, { status: 502 });
      }
      const nombres = (lista: unknown, campo: string): string[] => Array.isArray(lista) ? lista.flatMap((item) => typeof item === "string" ? [item] : item && typeof item[campo] === "string" ? [item[campo]] : []) : [];
      const sesion: Sesion = {
        tipo,
        id,
        usuario: String(datos.usuario || cuerpo.usuario),
        nombre: String(datos.nombre || datos.usuario || cuerpo.usuario),
        ...(typeof datos.token === "string" && datos.token ? { token: datos.token } : {}),
        roles: nombres(datos.roles, "nombre"),
        permisos: nombres(datos.permisos, "codigo"),
      };
      if (tipo === "cliente") sesion.cliente = {
        tipo: String(datos.cliente.tipo || ""), razonSocial: String(datos.cliente.razonSocial || sesion.nombre),
        ci: String(datos.cliente.ci || ""), nit: String(datos.cliente.nit || ""),
        telefono: String(datos.cliente.telefono || datos.cliente.contacto?.telefono || ""), correo: String(datos.cliente.correo || datos.cliente.contacto?.correo || ""),
      };
      try { await guardarSesion(sesion); }
      catch { return Response.json({ mensaje: "Las credenciales son válidas, pero esta web no pudo abrir la sesión. Revisa la configuración privada SESSION_SECRET del servidor.", codigo: "configuracion_sesion" }, { status: 503 }); }
      return Response.json({ aceptado: true, destino: tipo === "empleado" ? "/panel" : "/" });
    }
    return Response.json({ aceptado: true }, { headers: { "Server-Timing": `api;dur=${Date.now() - inicio}` } });
  } catch {
    return Response.json({ mensaje: "No se pudo procesar la solicitud de cuenta. Actualiza la página e intenta de nuevo." }, { status: 502 });
  }
}
