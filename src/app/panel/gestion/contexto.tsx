"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { ejecutarAccion, leerEstado, suscribir } from "@/negocio/almacen";
import type { DatosAccion, NombreAccion, ResultadoAccion } from "@/negocio/motor";
import type { Actor, Estado } from "@/negocio/tipos";
import s from "./gestion.module.css";

type Negocio = {
  estado: Estado;
  actor: Actor;
  puede: (permiso: string) => boolean;
  ejecutar: <N extends NombreAccion>(nombre: N, datos: DatosAccion<N>) => Promise<ResultadoAccion<N>>;
  avisar: (mensaje: string) => void;
};
const Contexto = createContext<Negocio | null>(null);

/** En el servidor devuelve null porque los datos de la demostración están en el navegador. */
export const useEstadoDemo = () => useSyncExternalStore<Estado | null>(suscribir, leerEstado, () => null);

/** Entrega los datos y las acciones a las pantallas. Aquí se conectará la API. */
export function NegocioProvider({ estado, actor, children }: { estado: Estado; actor: Actor; children: ReactNode }) {
  const [aviso, setAviso] = useState("");
  const avisar = useCallback((mensaje: string) => setAviso(mensaje), []);
  useEffect(() => {
    if (!aviso) return;
    const reloj = setTimeout(() => setAviso(""), 4500);
    return () => clearTimeout(reloj);
  }, [aviso]);
  const valor = useMemo<Negocio>(() => ({
    estado, actor, avisar,
    puede: permiso => actor.permisos.includes(permiso),
    ejecutar: (nombre, datos) => ejecutarAccion(nombre, datos, actor),
  }), [estado, actor, avisar]);
  return (
    <Contexto.Provider value={valor}>
      {children}
      <div className={s.avisos} role="status" aria-live="polite">{aviso && <p key={aviso}>✓ {aviso}</p>}</div>
    </Contexto.Provider>
  );
}

export function useNegocio() {
  const negocio = useContext(Contexto);
  if (!negocio) throw new Error("Esta pantalla necesita NegocioProvider.");
  return negocio;
}
