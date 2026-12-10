export class ErrorCliente extends Error {
  constructor(
    mensaje: string,
    public estado: number,
    public campos: Record<string, string[]> = {},
    public codigo = "",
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
    throw new ErrorCliente(
      datos.mensaje || "No se pudo completar la operación.",
      respuesta.status,
      datos.errors ?? {},
      datos.code ?? "",
    );
  }
  return datos as T;
}

export async function subirArchivo(archivo: File, categoria: "comprobantes" | "perfiles" | "productos" | "insumos" = "comprobantes"): Promise<{ url: string }> {
  const form = new FormData();
  form.append("archivo", archivo);
  form.append("categoria", categoria);
  const respuesta = await fetch("/api/archivos", { method: "POST", body: form, cache: "no-store" });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    throw new ErrorCliente(datos.mensaje || "No se pudo subir el archivo.", respuesta.status, datos.errors ?? {});
  }
  return datos as { url: string };
}

export function detalleCamposError(err: unknown): string[] {
  if (!(err instanceof ErrorCliente) || !err.campos) return [];
  return Object.entries(err.campos).flatMap(([campo, lista]) =>
    (Array.isArray(lista) ? lista : [String(lista)]).map((msg) => `${campo}: ${msg}`),
  );
}
