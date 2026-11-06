let ultimaConexion = 0;
let pendiente: Promise<void> | null = null;

/** GET sin datos personales: aprovecha el tiempo en que se completa el formulario. */
export function verificarConexionCuentas(): Promise<void> {
  if (Date.now() - ultimaConexion < 20000) return Promise.resolve();
  if (pendiente) return pendiente;
  pendiente = (async () => {
    const respuesta = await fetch("/api/cuentas/estado", { cache: "no-store", signal: AbortSignal.timeout(50000) });
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok || !datos.disponible) throw new Error(datos.mensaje || "No se pudo comprobar la conexión con el servicio de cuentas. Tus datos no se han enviado.");
    ultimaConexion = Date.now();
  })().finally(() => { pendiente = null; });
  return pendiente;
}
