"use client";
import { useState } from "react";
import type { Punto } from "@/negocio/tipos";
import Mapa from "../panel/gestion/mapa";

const SUCRE_CENTRO: Punto = { lat: -19.0353, lng: -65.2592 };

export default function SelectorUbicacion({
  punto,
  cambiar,
}: {
  punto: Punto;
  cambiar: (p: Punto) => void;
}) {
  const [aviso, setAviso] = useState("");
  const [mapaKey, setMapaKey] = useState(0);

  function ubicarme() {
    if (!navigator.geolocation) {
      setAviso("Tu navegador no permite obtener la ubicación automáticamente. Marca el punto en el mapa.");
      return;
    }
    setAviso("Buscando tu ubicación actual…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const nuevo = {
          lat: Number(coords.latitude.toFixed(6)),
          lng: Number(coords.longitude.toFixed(6)),
        };
        cambiar(nuevo);
        setMapaKey((k) => k + 1);
        setAviso("Ubicación detectada. Si hace falta, ajusta el pin tocando el mapa.");
      },
      () => setAviso("No se pudo obtener tu ubicación. Toca el mapa para marcar tu dirección."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function editarCoordenada(campo: keyof Punto, raw: string) {
    const n = Number(raw);
    if (!raw || !Number.isFinite(n)) return;
    if (campo === "lat" && (n < -90 || n > 90)) return;
    if (campo === "lng" && (n < -180 || n > 180)) return;
    cambiar({ ...punto, [campo]: n });
    setMapaKey((k) => k + 1);
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <strong style={{ fontSize: 14 }}>Ubicación en el mapa (para el repartidor)</strong>
        <button
          type="button"
          onClick={ubicarme}
          style={{
            padding: "6px 12px",
            borderRadius: 10,
            border: "1px solid var(--tienda-borde, #b7cbd8)",
            background: "transparent",
            color: "inherit",
            font: "inherit",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          Usar mi ubicación GPS
        </button>
      </div>
      <Mapa
        key={mapaKey}
        descripcion="Marca tu ubicación de entrega en el mapa"
        puntos={[punto]}
        elegir={(p) => {
          cambiar(p);
          setAviso("Punto marcado en el mapa.");
        }}
      />
      <small role="status">
        {aviso || "Toca el mapa para mover el pin exacto de entrega. Esta ubicación se envía al repartidor."}
        {" · "}
        Coordenadas: {punto.lat.toFixed(5)}, {punto.lng.toFixed(5)}{" "}
        <a
          href={`https://www.google.com/maps?q=${punto.lat},${punto.lng}`}
          target="_blank"
          rel="noreferrer"
        >
          Ver en Google Maps ↗
        </a>
      </small>
      <details>
        <summary style={{ cursor: "pointer", fontSize: 13 }}>Editar coordenadas manualmente</summary>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 8 }}>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
            Latitud
            <input
              type="number"
              step="any"
              value={punto.lat}
              onChange={(e) => editarCoordenada("lat", e.target.value)}
            />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
            Longitud
            <input
              type="number"
              step="any"
              value={punto.lng}
              onChange={(e) => editarCoordenada("lng", e.target.value)}
            />
          </label>
        </div>
      </details>
    </div>
  );
}

export { SUCRE_CENTRO };
