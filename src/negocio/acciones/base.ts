import type { Actor, Estado } from "../tipos";

/** "cliente": la usa el propio cliente. Las demás necesitan ese permiso del personal. */
export type Accion<D, R = void> = {
  permiso: string;
  nombre: string;
  ejecutar: (estado: Estado, datos: D, actor: Actor) => R;
};

export const accion = <D, R = void>(permiso: string, nombre: string, ejecutar: Accion<D, R>["ejecutar"]): Accion<D, R> =>
  ({ permiso, nombre, ejecutar });
