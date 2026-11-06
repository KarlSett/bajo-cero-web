type Consulta = <T>(ruta: string, opciones?: RequestInit) => Promise<T>;

/** Caché efímera por instancia del panel: nunca comparte datos entre cuentas. */
export function crearCachePanel(consultar: Consulta, ttl = 15000, ahora = () => Date.now()): Consulta {
  const resultados = new Map<string, { datos: unknown; vence: number }>();
  const pendientes = new Map<string, Promise<unknown>>();
  let version = 0;
  return async function consulta<T>(ruta: string, opciones?: RequestInit): Promise<T> {
    const lectura = !opciones?.method || opciones.method === "GET";
    if (!lectura) {
      version++; resultados.clear(); pendientes.clear();
      return consultar<T>(ruta, opciones);
    }
    const forzar = opciones?.cache === "reload";
    const disponible = resultados.get(ruta);
    if (!forzar && disponible && disponible.vence > ahora()) return disponible.datos as T;
    if (!forzar && pendientes.has(ruta)) return pendientes.get(ruta) as Promise<T>;
    const inicio = version;
    const solicitud = consultar<T>(ruta, opciones).then(datos => {
      if (inicio === version && pendientes.get(ruta) === solicitud) resultados.set(ruta, { datos, vence: ahora() + ttl });
      return datos;
    }).catch(e => {
      if (e && typeof e === "object" && "estado" in e && (e.estado === 401 || e.estado === 403)) {
        version++; resultados.clear(); pendientes.clear();
      }
      throw e;
    }).finally(() => { if (pendientes.get(ruta) === solicitud) pendientes.delete(ruta); });
    pendientes.set(ruta, solicitud);
    return solicitud;
  };
}
