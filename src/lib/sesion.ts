import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

export type Sesion = {
  tipo: "cliente" | "empleado";
  id: number;
  usuario: string;
  nombre: string;
  roles: string[];
  permisos: string[];
  cliente?: { tipo: string; razonSocial: string; ci: string; nit: string; telefono: string; correo: string };
};

const nombreCookie = "bajocero-sesion";
const duracion = 8 * 60 * 60;
const globalSesiones = globalThis as typeof globalThis & { bajoCeroSesiones?: Map<string, { sesion: Sesion; vence: number }> };
const sesiones = globalSesiones.bajoCeroSesiones ??= new Map();

export async function guardarSesion(sesion: Sesion) {
  const jar = await cookies();
  const anterior = jar.get(nombreCookie)?.value;
  if (anterior) sesiones.delete(anterior);
  for (const [clave, valor] of sesiones) if (valor.vence < Date.now()) sesiones.delete(clave);
  const clave = randomBytes(32).toString("hex");
  sesiones.set(clave, { sesion, vence: Date.now() + duracion * 1000 });
  jar.set(nombreCookie, clave, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: duracion });
}

export async function leerSesion(): Promise<Sesion | null> {
  const clave = (await cookies()).get(nombreCookie)?.value;
  const entrada = clave ? sesiones.get(clave) : undefined;
  if (!entrada || entrada.vence < Date.now()) {
    if (clave) sesiones.delete(clave);
    return null;
  }
  return entrada.sesion;
}

export async function cerrarSesion() {
  const jar = await cookies();
  const clave = jar.get(nombreCookie)?.value;
  if (clave) sesiones.delete(clave);
  jar.delete(nombreCookie);
}

export async function consultarApi(ruta: string, sesion: Sesion) {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) throw new Error("La conexión con el servidor no está configurada.");
  const respuesta = await fetch(new URL(ruta, base), {
    headers: { [sesion.tipo === "empleado" ? "X-Empleado-Id" : "X-Cliente-Id"]: String(sesion.id) },
    cache: "no-store", signal: AbortSignal.timeout(20000),
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw Object.assign(new Error(datos.detail || datos.mensaje || "No se pudieron cargar los datos. Inténtalo nuevamente."), { estado: respuesta.status });
  return datos;
}
