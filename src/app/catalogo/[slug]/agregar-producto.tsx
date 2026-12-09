"use client";
import { useState } from "react";
import { useCatalogo } from "../../tienda/catalogo";
import type { Producto } from "../../tienda/datos";
import { useTienda } from "../../tienda/interacciones";
import Icono from "../../tienda/icono";
import styles from "../../tienda/tienda.module.css";
import pStyles from "./producto.module.css";

export default function AgregarProducto({ producto }: { producto: Producto }) {
  const [cantidad, setCantidad] = useState(1);
  const { agregar, ultimoAgregado } = useTienda();
  const { stock } = useCatalogo();
  const disponible = stock(producto.id);
  const agotado = disponible === 0;
  const maximo = disponible ?? 99;
  const agregado = ultimoAgregado === producto.id;

  return (
    <div>
      {disponible !== null && (
        <p className={styles.nota} style={{ marginTop: 0, marginBottom: 16 }}>
          {agotado ? "Sin stock por ahora." : `${disponible} unidades disponibles en línea.`}
        </p>
      )}
      <div className={pStyles.controles}>
        <div className={styles.cantidad}>
          <button
            type="button"
            aria-label={`Restar ${producto.nombre}`}
            disabled={cantidad <= 1}
            onClick={() => setCantidad((c) => Math.max(1, c - 1))}
          >
            −
          </button>
          <span aria-live="polite">{cantidad}</span>
          <button
            type="button"
            aria-label={`Sumar ${producto.nombre}`}
            disabled={cantidad >= maximo}
            onClick={() => setCantidad((c) => Math.min(maximo, c + 1))}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className={styles.botonPrincipal}
          disabled={agotado}
          onClick={() => agregar(producto, cantidad)}
        >
          {agregado ? "Agregado ✓" : "Agregar al carrito"}
          <Icono nombre="carrito" />
        </button>
      </div>
    </div>
  );
}
