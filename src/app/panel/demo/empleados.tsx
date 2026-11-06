"use client";

import { useState } from "react";
import styles from "./panel.module.css";

import type { EmpleadoFila } from "./equipo-demo";

const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export default function Empleados({ filas, demo = true }: { filas: EmpleadoFila[]; demo?: boolean }) {
  const [busqueda, setBusqueda] = useState("");
  const [rol, setRol] = useState("");
  const [estado, setEstado] = useState("");
  const roles = [...new Set(filas.map((fila) => fila.rol))];
  const consulta = normalizar(busqueda);
  const resultados = filas.filter((fila) =>
    (!rol || fila.rol === rol) && (!estado || fila.estado === estado) &&
    normalizar(`${fila.nombres} ${fila.apellidos} ${fila.ci} ${fila.nombreUsuario}`).includes(consulta),
  );

  return (
    <>
      <div className={styles.filtros}>
        <label>Buscar personal<input type="search" placeholder="Nombre, CI o usuario" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
        <label>Rol<select value={rol} onChange={(e) => setRol(e.target.value)}><option value="">Todos los roles</option>{roles.map((valor) => <option key={valor}>{valor}</option>)}</select></label>
        <label>Estado<select value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos los estados</option><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label>
        <button type="button" onClick={() => { setBusqueda(""); setRol(""); setEstado(""); }}>Limpiar filtros</button>
      </div>
      <p role="status" className={styles.resultados}>{resultados.length} de {filas.length} empleados en esta consulta{demo ? " · Datos de prueba" : ""}</p>
      <div className={styles.tabla}>
        <table>
          <thead><tr><th scope="col">Empleado</th><th scope="col">Usuario</th><th scope="col">Rol</th><th scope="col">Estado</th><th scope="col">Ingreso</th></tr></thead>
          <tbody>{resultados.map((fila) => (
            <tr key={fila.id}>
              <td><strong>{fila.nombres} {fila.apellidos}</strong><small>CI {fila.ci}</small></td>
              <td>{fila.nombreUsuario}</td>
              <td><span className={styles.insignia}>{fila.rol}</span></td>
              <td><span className={styles.estadoEmpleado} data-activo={fila.estado === "activo"}>{fila.estado === "activo" ? "Activo" : "Inactivo"}</span></td>
              <td><time dateTime={fila.ingresoFecha}>{fila.ingresoFecha}</time></td>
            </tr>
          ))}</tbody>
        </table>
        {resultados.length === 0 && <p>No hay empleados que coincidan con los filtros.</p>}
      </div>
    </>
  );
}
