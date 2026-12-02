import { aplicar, auditar, type DatosAccion, type NombreAccion } from "./motor";
import { crearSemilla, VERSION } from "./semilla";
import type { Actor, Estado } from "./tipos";
import { ErrorNegocio } from "./util";

const CLAVE = "bajocero-demo-v1";
const EVENTO = "bajocero-demo";
let textoLeido: string | null = null;
let estadoLeido: Estado | null = null;

function escribir(estado: Estado) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado));
  } catch {
    throw new ErrorNegocio("No queda espacio para guardar en este navegador. Usa imágenes más pequeñas o reinicia la demostración.");
  }
}

/** Lee siempre la versión guardada más reciente para incluir los cambios de otras pestañas. */
export function leerEstado(): Estado {
  let texto = localStorage.getItem(CLAVE);
  if (texto && texto === textoLeido && estadoLeido) return estadoLeido;
  let estado: Estado | null = null;
  try { estado = texto ? JSON.parse(texto) : null; } catch { /* Los datos dañados se reemplazan. */ }
  if (estado?.version !== VERSION) {
    estado = crearSemilla();
    escribir(estado);
    texto = localStorage.getItem(CLAVE);
  }
  textoLeido = texto;
  estadoLeido = estado;
  return estado;
}

function guardar(estado: Estado) {
  escribir(estado);
  window.dispatchEvent(new Event(EVENTO));
}

/** Cambios de empleados y roles, que usan el mismo contrato que la API. */
export function modificarEstado<R>(operacion: string, responsable: string, cambiar: (estado: Estado) => R): R {
  const anterior = leerEstado();
  const copia = structuredClone(anterior);
  const resultado = cambiar(copia);
  auditar(anterior, copia, operacion, responsable);
  guardar(copia);
  return resultado;
}

/** Es asíncrona para poder reemplazarla después por una llamada a la API. */
export async function ejecutarAccion<N extends NombreAccion>(nombre: N, datos: DatosAccion<N>, actor: Actor) {
  const { estado, resultado } = aplicar(leerEstado(), nombre, datos, actor);
  guardar(estado);
  return resultado;
}

export const reiniciarDemo = () => guardar(crearSemilla());

export function suscribir(avisar: () => void) {
  const otraPestana = (e: StorageEvent) => { if (e.key === CLAVE) avisar(); };
  window.addEventListener("storage", otraPestana);
  window.addEventListener(EVENTO, avisar);
  return () => {
    window.removeEventListener("storage", otraPestana);
    window.removeEventListener(EVENTO, avisar);
  };
}
