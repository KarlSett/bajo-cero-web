export class ErrorCliente extends Error {
  constructor(
    mensaje: string,
    public estado: number,
    public campos: Record<string, string[]> = {},
  ) {
    super(mensaje);
  }
}

export async function apiCliente<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const respuesta = await fetch(`/api/cliente/${ruta}`, {
    ...opciones,
    headers: { "Content-Type": "application/json", ...opciones?.headers },
    cache: "no-store",
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    throw new ErrorCliente(datos.mensaje || "No se pudo completar la operación.", respuesta.status, datos.errors);
  }
  return datos as T;
}
