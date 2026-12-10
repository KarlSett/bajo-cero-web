/**
 * Caché ligera en memoria del servidor Next.js con deduplicación de solicitudes simultáneas (coalescing)
 * y refresco en segundo plano (stale-while-revalidate) para reducir viajes repetidos a Render.
 */
type Entrada<T> = {
  valor: T;
  frescoHasta: number;
  validoHasta: number;
};

const almacenamiento = new Map<string, Entrada<unknown>>();
const enVuelo = new Map<string, Promise<unknown>>();
const MAX_ENTRADAS = 500;

function podarSiCrece() {
  if (almacenamiento.size < MAX_ENTRADAS) return;
  const ahora = Date.now();
  for (const [k, v] of almacenamiento) {
    if (v.validoHasta <= ahora) almacenamiento.delete(k);
  }
  while (almacenamiento.size >= MAX_ENTRADAS) {
    const primera = almacenamiento.keys().next().value;
    if (primera === undefined) break;
    almacenamiento.delete(primera);
  }
}

export async function obtenerConCache<T>(
  clave: string,
  cargar: () => Promise<T>,
  opciones: { ttlMs: number; staleMs?: number; forzar?: boolean },
): Promise<{ valor: T; origen: "cache" | "stale" | "red" }> {
  const ahora = Date.now();
  const staleMs = opciones.staleMs ?? 0;
  const existente = almacenamiento.get(clave) as Entrada<T> | undefined;

  if (!opciones.forzar && existente) {
    if (existente.frescoHasta > ahora) {
      return { valor: existente.valor, origen: "cache" };
    }
    if (existente.validoHasta > ahora) {
      // Devuelve respuesta inmediata y refresca en segundo plano sin duplicar llamadas.
      if (!enVuelo.has(clave)) {
        const promesa = cargar()
          .then((nuevo) => {
            const t = Date.now();
            podarSiCrece();
            almacenamiento.set(clave, { valor: nuevo, frescoHasta: t + opciones.ttlMs, validoHasta: t + opciones.ttlMs + staleMs });
            return nuevo;
          })
          .catch(() => existente.valor)
          .finally(() => {
            if (enVuelo.get(clave) === promesa) enVuelo.delete(clave);
          });
        enVuelo.set(clave, promesa);
      }
      return { valor: existente.valor, origen: "stale" };
    }
  }

  if (!opciones.forzar && enVuelo.has(clave)) {
    const valor = (await enVuelo.get(clave)) as T;
    return { valor, origen: "red" };
  }

  const solicitud = cargar()
    .then((valor) => {
      if (opciones.ttlMs > 0 || staleMs > 0) {
        const t = Date.now();
        podarSiCrece();
        almacenamiento.set(clave, { valor, frescoHasta: t + opciones.ttlMs, validoHasta: t + opciones.ttlMs + staleMs });
      }
      return valor;
    })
    .finally(() => {
      if (enVuelo.get(clave) === solicitud) enVuelo.delete(clave);
    });

  enVuelo.set(clave, solicitud);
  const valor = await solicitud;
  return { valor, origen: "red" };
}

export function invalidarCacheServidor(clave: string) {
  almacenamiento.delete(clave);
}

export function invalidarCachePrefijo(prefijo: string) {
  for (const clave of almacenamiento.keys()) {
    if (clave.startsWith(prefijo)) almacenamiento.delete(clave);
  }
}
