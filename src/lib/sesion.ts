import { cookies } from "next/headers";
import { cifrarSesion, descifrarSesion } from "./cookie-sesion";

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

export async function guardarSesion(sesion: Sesion) {
  const jar = await cookies();
  const valor = cifrarSesion(sesion, Date.now() + duracion * 1000);
  jar.set(nombreCookie, valor, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: duracion });
}

export async function leerSesion(): Promise<Sesion | null> {
  const valor = (await cookies()).get(nombreCookie)?.value;
  if (!valor) return null;
  const identidad = descifrarSesion(valor);
  return identidad ? { ...identidad, roles: [], permisos: [] } : null;
}

export async function cerrarSesion() {
  const jar = await cookies();
  jar.delete(nombreCookie);
}

/** Encabezados para llamar a la API desde este servidor. La clave (API_KEY) nunca llega al navegador. */
export function encabezadosApi(extra: Record<string, string> = {}): Record<string, string> {
  const clave = process.env.API_KEY;
  return clave ? { ...extra, "X-Api-Key": clave } : extra;
}

export async function consultarApi(ruta: string, sesion: Sesion) {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) throw new Error("La conexión con el servidor no está configurada.");
  const respuesta = await fetch(new URL(ruta, base), {
    headers: encabezadosApi({ [sesion.tipo === "empleado" ? "X-Empleado-Id" : "X-Cliente-Id"]: String(sesion.id) }),
    cache: "no-store", signal: AbortSignal.timeout(20000),
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw Object.assign(new Error(datos.detail || datos.mensaje || "No se pudieron cargar los datos. Inténtalo nuevamente."), { estado: respuesta.status });
  return datos;
}
