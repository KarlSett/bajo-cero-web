"use client";
import { useState } from "react";
import type { MedioPago } from "@/negocio/tipos";
import { SubirImagen } from "./imagen";
import { medios } from "./textos";
import { Lista, Numero, type Opcion, type Valores } from "./ui";

export const opcionesMedio = Object.entries(medios) as [MedioPago, string][];

/** Campos de cobro que usan ventas, pedidos y entregas. El QR exige comprobante. */
export function CamposCobro({ importe, comprobante, cambiarComprobante, medios: opciones = opcionesMedio }: {
  importe: number; comprobante: string; cambiarComprobante: (imagen: string) => void; medios?: readonly Opcion[];
}) {
  const [medio, setMedio] = useState(String(opciones[0][0]));
  return (
    <>
      <Numero titulo="Importe (Bs)" nombre="importe" valor={importe} decimales />
      <Lista titulo="Medio de pago" nombre="medio" opciones={opciones} onChange={e => setMedio(e.target.value)} />
      {medio === "qr" && (
        <SubirImagen titulo="Comprobante QR" valor={comprobante} cambiar={cambiarComprobante} ayuda="El pago quedará en revisión hasta que una persona autorizada lo confirme." />
      )}
    </>
  );
}

export const leerCobro = (v: Valores, comprobante: string) =>
  ({ importe: v.numero("importe"), medio: v.opcion<MedioPago>("medio"), comprobante });
