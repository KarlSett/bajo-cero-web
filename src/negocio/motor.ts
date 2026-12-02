import { accionesOperacion } from "./acciones/operacion";
import { accionesReparto } from "./acciones/reparto";
import { accionesVentas } from "./acciones/ventas";
import type { Accion } from "./acciones/base";
import type { Actor, Estado } from "./tipos";
import { ahora, exigir, siguienteId } from "./util";

export const acciones = { ...accionesVentas, ...accionesOperacion, ...accionesReparto };
export type NombreAccion = keyof typeof acciones;
export type DatosAccion<N extends NombreAccion> = Parameters<(typeof acciones)[N]["ejecutar"]>[1];
export type ResultadoAccion<N extends NombreAccion> = ReturnType<(typeof acciones)[N]["ejecutar"]>;

const sinAuditar = new Set(["version", "secuencias", "auditoria", "movimientos", "notificaciones"]);
type Registro = Record<string, unknown>;

const claveDe = (r: Registro) =>
  String(r.id ?? r.empleadoId ?? r.rolId ?? r.clave ?? (r.loteId ? `Lote ${r.loteId} en ${r.ubicacion}` : `Insumo ${r.insumoId} en D${r.depositoId}`));

/** Las imágenes no se copian en la auditoría. */
const resumir = (valor: unknown) =>
  JSON.stringify(valor, (_, v) => (typeof v === "string" && v.startsWith("data:image/") ? "(imagen)" : v));

/** Compara los datos y guarda solo los campos que cambiaron. */
export function auditar(antes: Estado, despues: Estado, operacion: string, responsable: string) {
  for (const entidad of Object.keys(despues) as (keyof Estado)[]) {
    if (sinAuditar.has(entidad)) continue;
    const previos = new Map((antes[entidad] as unknown as Registro[]).map(r => [claveDe(r), r]));
    for (const actual of despues[entidad] as unknown as Registro[]) {
      const clave = claveDe(actual);
      const previo = previos.get(clave);
      const campos = Object.keys(actual).filter(c => JSON.stringify(previo?.[c]) !== JSON.stringify(actual[c]));
      if (!campos.length) continue;
      const elegir = (r: Registro) => resumir(Object.fromEntries(campos.map(c => [c, r[c]])));
      despues.auditoria.push({
        id: siguienteId(despues, "auditoria"), fecha: ahora(), responsable, operacion, entidad, registro: clave,
        antes: previo ? elegir(previo) : "", despues: elegir(actual),
      });
    }
  }
}

/**
 * Ejecuta una acción sobre una copia: si algo falla, el estado original no cambia.
 * En el backend, cada acción será un endpoint dentro de una transacción.
 */
export function aplicar<N extends NombreAccion>(estado: Estado, nombre: N, datos: DatosAccion<N>, actor: Actor) {
  const accion = acciones[nombre] as Accion<DatosAccion<N>, ResultadoAccion<N>>;
  const permitido = accion.permiso === "cliente"
    ? actor.tipo === "cliente"
    : actor.tipo === "empleado" && actor.permisos.includes(accion.permiso);
  exigir(permitido, "Tu cuenta no tiene permiso para hacer esta acción.");
  const copia = structuredClone(estado);
  const resultado = accion.ejecutar(copia, structuredClone(datos), actor);
  auditar(estado, copia, accion.nombre, actor.nombre);
  return { estado: copia, resultado };
}
