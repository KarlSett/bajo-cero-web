import { cookies } from "next/headers";
import { cifrarSesion, descifrarSesion } from "./cookie-sesion";
import { invalidarCacheServidor, obtenerConCache } from "./cache-servidor";

export type Sesion = {
  tipo: "cliente" | "empleado";
  id: number;
  usuario: string;
  nombre: string;
  token?: string;
  roles: string[];
  permisos: string[];
  cliente?: { tipo: string; razonSocial: string; ci: string; nit: string; telefono: string; correo: string };
};

const nombreCookie = "bajocero-sesion";
const duracion = 8 * 60 * 60;
const claveContexto = (sesion: Pick<Sesion, "tipo" | "id">) => `auth:contexto:${sesion.tipo}:${sesion.id}`;

export async function guardarSesion(sesion: Sesion) {
  const jar = await cookies();
  const valor = cifrarSesion(sesion, Date.now() + duracion * 1000);
  jar.set(nombreCookie, valor, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: duracion });
  invalidarCacheServidor(claveContexto(sesion));
}

export async function leerSesion(): Promise<Sesion | null> {
  const valor = (await cookies()).get(nombreCookie)?.value;
  if (!valor) return null;
  const identidad = descifrarSesion(valor);
  return identidad ? { ...identidad, roles: [], permisos: [] } : null;
}

export async function cerrarSesion() {
  const jar = await cookies();
  const actual = jar.get(nombreCookie)?.value;
  const identidad = actual ? descifrarSesion(actual) : null;
  if (identidad) invalidarCacheServidor(claveContexto(identidad));
  jar.delete(nombreCookie);
}

/** Encabezados para llamar a la API desde este servidor. La clave (API_KEY) nunca llega al navegador. */
export function encabezadosApi(extra: Record<string, string> = {}): Record<string, string> {
  const clave = process.env.API_KEY;
  return clave ? { ...extra, "X-Api-Key": clave } : extra;
}

/** Envía Authorization: Bearer <jwt> si existe token en la cookie cifrada; si no, usa el header de actor. */
export function encabezadosActor(sesion: Pick<Sesion, "tipo" | "id" | "token">, extra: Record<string, string> = {}): Record<string, string> {
  const auth: Record<string, string> = sesion.token
    ? { Authorization: `Bearer ${sesion.token}` }
    : { [sesion.tipo === "empleado" ? "X-Empleado-Id" : "X-Cliente-Id"]: String(sesion.id) };
  return encabezadosApi({ ...extra, ...auth });
}

/** Elimina el JWT privado antes de serializar la sesión hacia el navegador. */
export function sesionPublica(sesion: Sesion | null): Omit<Sesion, "token"> | null {
  if (!sesion) return null;
  const { token: _oculto, ...publica } = sesion;
  void _oculto;
  return publica;
}

export async function consultarApi(ruta: string, sesion: Sesion) {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) throw new Error("La conexión con el servidor no está configurada.");
  const respuesta = await fetch(new URL(ruta, base), {
    headers: encabezadosActor(sesion),
    cache: "no-store", signal: AbortSignal.timeout(20000),
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw Object.assign(new Error(datos.detail || datos.mensaje || "No se pudieron cargar los datos. Inténtalo nuevamente."), { estado: respuesta.status });
  return datos;
}

/**
 * Consulta /api/auth/contexto deduplicando peticiones simultáneas del mismo actor.
 * En lecturas (forzar=false) reutiliza el contexto por 10 s fuera de pruebas; en escrituras (forzar=true) siempre valida en vivo.
 */
export async function consultarContextoAuth(sesion: Sesion, forzar = false) {
  const clave = claveContexto(sesion);
  const ttlMs = process.env.NODE_ENV === "test" || forzar ? 0 : 10_000;
  try {
    const { valor } = await obtenerConCache(clave, () => consultarApi("/api/auth/contexto", sesion), {
      ttlMs,
      forzar,
    });
    return valor as { permisos?: (string | { codigo: string })[]; roles?: (string | { nombre: string })[] };
  } catch (e) {
    invalidarCacheServidor(clave);
    throw e;
  }
}

export function invalidarContextoAuth(sesion: Pick<Sesion, "tipo" | "id">) {
  invalidarCacheServidor(claveContexto(sesion));
}
