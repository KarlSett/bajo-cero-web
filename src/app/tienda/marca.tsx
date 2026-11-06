"use client";

import { useId } from "react";
import styles from "./tienda.module.css";

/** Recorta el espacio transparente en el SVG; los píxeles del archivo original no se redibujan. */
export default function Marca({ tono = "adaptable", decorativa = false, grande = false }: { tono?: "adaptable" | "claro" | "original"; decorativa?: boolean; grande?: boolean }) {
  const id = useId().replace(/:/g, "");
  const archivo = grande ? "/marca/logo-original.webp" : "/marca/logo-navegacion.webp";
  return <svg className={styles.marcaVector} viewBox="5 281 923 407" preserveAspectRatio="xMidYMid meet" data-tono={tono} role={decorativa ? undefined : "img"} aria-label={decorativa ? undefined : "Bajo Cero"} aria-hidden={decorativa || undefined}>
    <defs>
      <filter id={`${id}-blanco`} colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" /></filter>
      <clipPath id={`${id}-simbolo`}><rect x="357" y="290" width="219" height="208" /></clipPath>
      <mask id={`${id}-letras`} maskUnits="userSpaceOnUse" x="0" y="0" width="960" height="960"><rect width="960" height="960" fill="white" /><rect x="357" y="290" width="219" height="208" fill="black" /></mask>
    </defs>
    <g className={styles.marcaColor}><image href={archivo} width="960" height="960" /></g>
    <g className={styles.marcaNegativa}><image href={archivo} width="960" height="960" filter={`url(#${id}-blanco)`} mask={`url(#${id}-letras)`} /><image href={archivo} width="960" height="960" clipPath={`url(#${id}-simbolo)`} /></g>
  </svg>;
}
