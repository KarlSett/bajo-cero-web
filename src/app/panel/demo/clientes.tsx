"use client";

import { useState } from "react";
import styles from "./panel.module.css";

const clientes = [
  { usuario: "particular.demo", nombre: "Lucía Vargas", tipo: "Particular", contacto: "lucia@example.com" },
  { usuario: "empresa.demo", nombre: "Distribuidora Valle Demo", tipo: "Empresa", contacto: "compras@example.com" },
  { usuario: "minorista.demo", nombre: "Mercado Central Demo", tipo: "Empresa", contacto: "pedidos@example.com" },
];

export default function Clientes() {
  const [busqueda, setBusqueda] = useState("");
  const [tipoCuenta, setTipoCuenta] = useState("");
  const filtro = busqueda.trim().toLocaleLowerCase("es");
  const visibles = clientes.filter(({ usuario, nombre, tipo }) =>
    (!tipoCuenta || tipo === tipoCuenta) && [usuario, nombre, tipo].some((valor) => valor.toLocaleLowerCase("es").includes(filtro)),
  );

  return (
    <>
      <div className={styles.catalogoCabecera}>
        <div><strong>Directorio de clientes</strong><p>Datos ficticios · Vista de prueba</p></div>
        <label className={styles.buscar}>Buscar clientes
          <input type="search" value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Nombre, usuario o tipo" />
        </label>
      </div>
      <div className={styles.filtros}><label>Tipo de cuenta<select value={tipoCuenta} onChange={(e) => setTipoCuenta(e.target.value)}><option value="">Todos</option><option>Particular</option><option>Empresa</option></select></label></div>
      <div className={styles.tabla}>
        <table>
          <thead><tr><th scope="col">Cliente</th><th scope="col">Tipo de cuenta</th><th scope="col">Contacto</th></tr></thead>
          <tbody>{visibles.map(({ usuario, nombre, tipo, contacto }) => (
            <tr key={usuario}><td><strong>{nombre}</strong><small>{usuario}</small></td><td><span className={styles.insignia}>{tipo}</span></td><td>{contacto}</td></tr>
          ))}</tbody>
        </table>
        {visibles.length === 0 && <p>No hay clientes que coincidan con tu búsqueda.</p>}
      </div>
      <p role="status">{visibles.length} de {clientes.length} clientes de ejemplo</p>
    </>
  );
}
