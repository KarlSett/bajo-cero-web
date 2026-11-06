"use client";
import { useEffect, useState } from "react";
import { mensajeError } from "@/lib/personal";
import { useApiPersonal } from "./acceso-api";
export default function useConsulta<T>(ruta: string, inicial: T) {
  const apiPersonal = useApiPersonal();
  const [version, setVersion] = useState(0);
  const clave = `${ruta}|${version}`;
  const [respuesta, setRespuesta] = useState<{ clave: string; datos: T; error: string }>({ clave: "", datos: inicial, error: "" });
  useEffect(() => {
    let activa = true;
    apiPersonal<T>(ruta, version > 0 ? { cache: "reload" } : undefined).then(datos => { if (activa) setRespuesta({ clave, datos, error: "" }); }).catch(e => { if (activa) setRespuesta(actual => ({ ...actual, clave, error: mensajeError(e) })); });
    return () => { activa = false; };
  }, [ruta, clave, apiPersonal, version]);
  return { datos: respuesta.datos, error: respuesta.clave === clave ? respuesta.error : "", cargando: respuesta.clave !== clave, recargar: () => setVersion(v => v + 1) };
}
