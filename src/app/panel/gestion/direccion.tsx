"use client";
import { useState } from "react";
import type { Direccion, Estado, Punto } from "@/negocio/tipos";
import { cobertura } from "@/negocio/comercial";
import Dialogo from "../dialogo";
import Mapa from "./mapa";
import { moneda } from "./textos";
import { Boton, Campo, Formulario, Texto } from "./ui";
import s from "./gestion.module.css";

/** Formulario de dirección que usan el cliente y el personal. */
export default function EditarDireccion({ direccion, estado, guardar, cerrar }: {
  direccion: Direccion | null; estado: Estado; guardar: (datos: Direccion) => Promise<unknown>; cerrar: () => void;
}) {
  const [punto, setPunto] = useState<Punto | null>(direccion ? { lat: direccion.lat, lng: direccion.lng } : null);
  const [aviso, setAviso] = useState("");
  const zona = punto && cobertura(estado, punto);
  const coordenada = (campo: keyof Punto, valor: string) => {
    const numero = Number(valor);
    if (valor && Number.isFinite(numero)) setPunto({ lat: punto?.lat ?? -19.0455, lng: punto?.lng ?? -65.2585, [campo]: numero });
  };
  function ubicarme() {
    if (!navigator.geolocation) { setAviso("Tu navegador no permite obtener la ubicación. Márcala en el mapa."); return; }
    setAviso("Buscando tu ubicación…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setAviso(""); setPunto({ lat: Number(coords.latitude.toFixed(6)), lng: Number(coords.longitude.toFixed(6)) }); },
      () => setAviso("No pudimos obtener tu ubicación. Márcala en el mapa."),
      { timeout: 10000 },
    );
  }
  return (
    <Dialogo titulo={direccion ? "Editar dirección" : "Nueva dirección"} cerrar={cerrar}>
      <Formulario boton="Guardar dirección" cancelar={cerrar} guardar={async v => {
        await guardar({
          id: direccion?.id ?? 0, alias: v.texto("alias"), direccion: v.texto("direccion"), referencias: v.texto("referencias"),
          contacto: v.texto("contacto"), telefono: v.texto("telefono"), lat: punto?.lat ?? 0, lng: punto?.lng ?? 0,
          estado: direccion?.estado ?? "activo",
        });
        cerrar();
      }}>
        <Texto titulo="Nombre corto" nombre="alias" valor={direccion?.alias} placeholder="Casa, oficina…" required />
        <Texto titulo="Calle, número y zona" nombre="direccion" valor={direccion?.direccion} required />
        <Texto titulo="Referencias" nombre="referencias" valor={direccion?.referencias} placeholder="Color de la puerta, frente a…" required ancho />
        <Texto titulo="Quién recibe" nombre="contacto" valor={direccion?.contacto} required />
        <Texto titulo="Teléfono de contacto" nombre="telefono" valor={direccion?.telefono} type="tel" required />
        <div className={s.campoMapa}>
          <div><strong>Marca la ubicación en el mapa</strong><Boton onClick={ubicarme}>Usar mi ubicación</Boton></div>
          <Mapa
            key={punto && aviso === "" ? "ubicado" : "inicial"} descripcion="Mapa para marcar la dirección"
            puntos={punto ? [punto] : []} zonas={estado.zonas.filter(z => z.estado === "activo").map(z => z.limites)} elegir={setPunto}
          />
          <p role="status" data-cubierta={!!zona || undefined}>
            {aviso || (!punto ? "Pulsa el mapa para poner el punto. Las zonas de entrega están pintadas."
              : zona ? `✓ Llegamos hasta aquí: ${zona.zona.nombre}, envío de ${moneda(zona.tarifa.costo)}.`
                : "Esta ubicación está fuera de las zonas de entrega. Puedes guardarla y elegir retiro en el local.")}
          </p>
          <details>
            <summary>Escribir las coordenadas</summary>
            <div className={s.campos}>
              <Campo titulo="Latitud"><input type="number" step="any" value={punto?.lat ?? ""} onChange={e => coordenada("lat", e.target.value)} /></Campo>
              <Campo titulo="Longitud"><input type="number" step="any" value={punto?.lng ?? ""} onChange={e => coordenada("lng", e.target.value)} /></Campo>
            </div>
          </details>
        </div>
      </Formulario>
    </Dialogo>
  );
}
