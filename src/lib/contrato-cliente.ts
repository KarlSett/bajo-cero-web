/**
 * Operaciones de la API de Render habilitadas para clientes autenticados mediante /api/cliente/[...ruta].
 * Alineado con ENDPOINTS.md. Las rutas son relativas a /api/ y ":id" representa un entero positivo.
 */
type MetodoCliente = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type OperacionCliente = readonly [metodo: MetodoCliente, ruta: string];

const operacionesCliente: readonly OperacionCliente[] = [
  // Contexto y ficha propia
  ["GET", "auth/contexto"],
  ["GET", "clientes/:id"],

  // Direcciones del cliente
  ["GET", "clientes/yo/direcciones"],
  ["POST", "clientes/yo/direcciones"],
  ["PUT", "clientes/yo/direcciones/:id"],

  // Historiales, saldos y notificaciones propias
  ["GET", "clientes/yo/historial"],
  ["GET", "clientes/yo/historial/compras"],
  ["GET", "clientes/yo/historial/pedidos"],
  ["GET", "clientes/yo/saldos"],
  ["GET", "clientes/yo/notificaciones"],
  ["POST", "clientes/yo/notificaciones/:id/leer"],

  // Pagos QR y cuotas de sus ventas
  ["GET", "clientes/yo/ventas/:id/pagos"],
  ["POST", "clientes/yo/ventas/:id/pagos/qr"],
  ["POST", "clientes/yo/ventas/:id/pagos/:id/comprobante"],
  ["GET", "clientes/yo/ventas/:id/cuotas"],
  ["POST", "clientes/yo/ventas/:id/cuotas"],

  // Pedidos web (cotizar, borrador, confirmar, seguimiento, cancelar)
  ["POST", "pedidos/cotizar"],
  ["POST", "pedidos"],
  ["POST", "pedidos/:id/confirmar"],
  ["GET", "pedidos/:id"],
  ["GET", "pedidos/:id/seguimiento"],
  ["GET", "pedidos/:id/seguimiento/stream"],
  ["POST", "pedidos/:id/cancelar"],

  // Promociones aplicables
  ["GET", "promociones/aplicables"],
];

const patronesCliente = operacionesCliente.map(([metodo, ruta]) => ({
  metodo,
  patron: new RegExp(`^${ruta.replaceAll(":id", "\\d+")}$`),
}));

/** Indica si el cliente autenticado puede invocar el método y ruta indicados. */
export function rutaClientePermitida(metodo: string, ruta: string): boolean {
  return patronesCliente.some((p) => p.metodo === metodo && p.patron.test(ruta));
}
