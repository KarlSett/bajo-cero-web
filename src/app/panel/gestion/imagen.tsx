"use client";
import Image from "next/image";
import { useState } from "react";
import { ErrorNegocio } from "@/negocio/util";
import { Campo } from "./ui";
import s from "./gestion.module.css";

const LADO_MAXIMO = 900;

/** Reduce la imagen antes de guardarla para cuidar el espacio del navegador. */
export async function prepararImagen(archivo: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(archivo.type)) throw new ErrorNegocio("Usa una imagen JPG, PNG o WebP.");
  if (archivo.size > 8 * 1024 * 1024) throw new ErrorNegocio("La imagen no puede superar 8 MB.");
  const mapa = await createImageBitmap(archivo).catch(() => { throw new ErrorNegocio("No se pudo abrir la imagen. Prueba con otra."); });
  const escala = Math.min(1, LADO_MAXIMO / Math.max(mapa.width, mapa.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(mapa.width * escala);
  lienzo.height = Math.round(mapa.height * escala);
  lienzo.getContext("2d")!.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
  mapa.close();
  return lienzo.toDataURL("image/webp", 0.82);
}

export function esImagenValida(src?: string | null): src is string {
  if (!src) return false;
  const limpio = src.trim();
  return limpio.startsWith("/") || /^https?:\/\/.+/i.test(limpio) || limpio.startsWith("data:image/");
}

/** Las imágenes cargadas (data: o externas https://) se muestran sin pasar por el optimizador de Next. */
export function Foto({ src, alt = "", lado = 48 }: { src: string; alt?: string; lado?: number }) {
  const limpio = src.trim();
  if (!esImagenValida(limpio)) return null;
  const sinOptimizar = limpio.startsWith("data:") || /^https?:\/\//i.test(limpio);
  return <Image className={s.foto} src={limpio} alt={alt} width={lado} height={lado} unoptimized={sinOptimizar} />;
}

export function SubirImagen({ titulo, valor, cambiar, ayuda = "JPG, PNG o WebP de hasta 8 MB." }: {
  titulo: string; valor: string; cambiar: (imagen: string) => void; ayuda?: string;
}) {
  const [error, setError] = useState("");
  return (
    <Campo titulo={titulo} ayuda={ayuda} ancho>
      <input
        type="file" accept="image/png,image/jpeg,image/webp"
        onChange={async e => {
          const archivo = e.target.files?.[0];
          if (!archivo) return;
          setError("");
          try { cambiar(await prepararImagen(archivo)); } catch (problema) { setError(problema instanceof Error ? problema.message : "No se pudo cargar la imagen."); }
        }}
      />
      {error && <span role="alert" className={s.errorCampo}>{error}</span>}
      {valor && <Foto src={valor} alt="Vista previa" lado={140} />}
    </Campo>
  );
}
