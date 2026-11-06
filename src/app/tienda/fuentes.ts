import localFont from "next/font/local";

export const textoTienda = localFont({
  src: "./fuentes/manrope-latin.woff2", weight: "400 800", display: "swap",
  variable: "--fuente-tienda", fallback: ["Arial", "sans-serif"], preload: true,
});
export const titulosTienda = localFont({
  src: [
    { path: "./fuentes/fraunces-latin.woff2", weight: "400 700", style: "normal" },
    { path: "./fuentes/fraunces-italic-latin.woff2", weight: "400 700", style: "italic" },
  ], display: "swap", variable: "--fuente-titulos", fallback: ["Georgia", "serif"], preload: false,
});
