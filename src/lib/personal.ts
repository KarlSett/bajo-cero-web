export type Permiso = { permisoId: number; codigo: string; descripcion: string };
export type Rol = { rolId: number; nombre: string; descripcion: string; estado: string; permisos?: string[]; cantidadPermisos?: number; empleadosVigentes?: number };
export type Vigencia = { rolId: number; nombre: string; fechaInicio: string; fechaFin: string | null; vigente: boolean };
export type Empleado = { empleadoId: number; nombres: string; apellidos: string; ci: string; nombreUsuario: string; estado: string; ingresoFecha: string; roles: Vigencia[]; rolesVigentes?: string[] };
export type Pagina<T> = { items: T[]; paginacion?: { pagina: number; total: number; totalPaginas: number } };

export class ErrorPersonal extends Error {
  constructor(mensaje: string, public estado: number, public campos: Record<string, string[]> = {}) { super(mensaje); }
}
export async function apiPersonal<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const r = await fetch(`/api/personal/${ruta}`, { ...opciones, headers: { "Content-Type": "application/json", ...opciones?.headers }, cache: "no-store" });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErrorPersonal(datos.mensaje || "No se pudo completar la operación.", r.status, datos.errors);
  return datos as T;
}
export function mensajeError(error: unknown) { return error instanceof Error ? error.message : "No se pudo completar la operación."; }
export const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
