/**
 * Operaciones de la API de Render habilitadas para clientes autenticados mediante /api/cliente/[...ruta].
 * Las rutas son relativas a /api/ y ":id" representa un entero positivo.
 */
type MetodoCliente = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type OperacionCliente = readonly [metodo: MetodoCliente, ruta: string];

const operacionesCliente: readonly OperacionCliente[] = [
  // Contexto y perfil propio
  ["GET", "auth/contexto"],
  ["GET", "clientes/yo"],
  ["PUT", "clientes/yo"],

  // Direcciones del cliente
  ["GET", "clientes/yo/direcciones"],
  ["POST", "clientes/yo/direcciones"],
  ["PUT", "clientes/yo/direcciones/:id"],
  ["DELETE", "clientes/yo/direcciones/:id"],

  // Historiales, saldos, crédito, envases y notificaciones propias
  ["GET", "clientes/yo/historial"],
  ["GET", "clientes/yo/historial/compras"],
  ["GET", "clientes/yo/historial/pedidos"],
  ["GET", "clientes/yo/credito"],
  ["GET", "clientes/yo/saldos"],
  ["GET", "clientes/yo/prestamos"],
  ["GET", "clientes/yo/notificaciones"],

  // Pedidos del cliente
  ["GET", "pedidos"],
  ["POST", "pedidos"],
  ["GET", "pedidos/:id"],
  ["GET", "pedidos/:id/seguimiento"],
  ["POST", "pedidos/:id/cancelar"],

  // Pagos QR y comprobantes de sus compras
  ["GET", "ventas/:id/comprobante"],
  ["POST", "ventas/:id/pagos"],
  ["POST", "ventas/:id/pagos/:id/comprobante"],

  // Datos comerciales necesarios para cotizar en checkout
  ["GET", "promociones/aplicables"],
  ["GET", "logistica/zonas"],
];

const patronesCliente = operacionesCliente.map(([metodo, ruta]) => ({
  metodo,
  patron: new RegExp(`^${ruta.replaceAll(":id", "\\d+")}$`),
}));

/** Indica si el cliente autenticado puede invocar el método y ruta indicados. */
export function rutaClientePermitida(metodo: string, ruta: string): boolean {
  return patronesCliente.some((p) => p.metodo === metodo && p.patron.test(ruta));
}
