import { dia } from "@/negocio/util";
export { moneda } from "@/app/tienda/datos";

const estados: Record<string, [texto: string, tono: string]> = {
  activo: ["Activo", "bien"], inactivo: ["Inactivo", "neutro"],
  confirmado: ["Confirmado", "info"], en_preparacion: ["En preparación", "alerta"], listo: ["Listo para reparto", "info"],
  listo_retiro: ["Listo para retirar", "info"], despachado: ["En reparto", "alerta"], entregado: ["Entregado", "bien"],
  retirado: ["Retirado", "bien"], entrega_fallida: ["Entrega fallida", "mal"], cancelado: ["Cancelado", "neutro"],
  pendiente: ["Pendiente", "alerta"], confirmada: ["Confirmada", "bien"], cancelada: ["Cancelada", "neutro"],
  pagado: ["Pagado", "bien"], parcial: ["Parcial", "alerta"], anulado: ["Anulado", "neutro"], rechazado: ["Rechazado", "mal"],
  completado: ["Completado", "bien"], pedida: ["Pedida", "info"], recibida: ["Recibida", "bien"],
  planificada: ["Planificada", "info"], en_proceso: ["En proceso", "alerta"], completada: ["Completada", "bien"],
  planificado: ["Planificado", "info"], en_ruta: ["En ruta", "alerta"], cerrado: ["Cerrado", "bien"],
  asignada: ["Asignada", "info"], en_camino: ["En camino", "alerta"], en_atencion: ["En atención", "alerta"],
  entregada: ["Entregada", "bien"], fallida: ["Fallida", "mal"], vigente: ["Vigente", "bien"], vencido: ["Vencido", "mal"],
  operativo: ["Operativo", "bien"], mantenimiento: ["En mantenimiento", "alerta"], habilitado: ["Habilitado", "bien"],
  suspendido: ["Suspendido", "mal"], disponible: ["Disponible", "bien"], finalizada: ["Finalizada", "bien"],
  activa: ["Activa", "bien"], inactiva: ["Inactiva", "neutro"], atendida: ["Atendida", "bien"], no_apta: ["No apta", "mal"], devuelto: ["Devuelto", "bien"], simulado: ["Registrado", "info"], fallido: ["Fallido", "mal"],
};

export const textoEstado = (estado: string) => estados[estado]?.[0] ?? estado;
export const tonoEstado = (estado: string) => estados[estado]?.[1] ?? "neutro";
export const medios = { efectivo: "Efectivo", qr: "QR", transferencia: "Transferencia", tarjeta: "Tarjeta" };

export const fecha = (valor: string | null | undefined) => (valor ? dia(valor).split("-").reverse().join("/") : "—");
export const fechaHora = (valor: string) =>
  new Date(valor).toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" });
export const numero = (valor: number) => valor.toLocaleString("es-BO", { maximumFractionDigits: 4 });
