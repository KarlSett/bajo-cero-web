"use client";
import { useState } from "react";
import { estadoPrestamo, pendientePrestamo } from "@/negocio/comercial";
import type { Cargo, MedioPago, TipoActivo } from "@/negocio/tipos";
import { hoy, redondear, sumar } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { opcionesMedio } from "./cobro";
import { useNegocio } from "./contexto";
import { fecha, fechaHora, moneda } from "./textos";
import { Area, Boton, Detalles, Formulario, Insignia, Lista, Numero, Pestanas, Seccion, Tabla, Texto } from "./ui";
import s from "./gestion.module.css";

export const condiciones = ["Buen estado", "Con desgaste", "Dañado"].map(c => [c, c] as const);

export default function Prestamos() {
  return (
    <section className={base.surface}>
      <Pestanas opciones={["Préstamos", "Envases y equipos"]}>{activa => (activa === "Préstamos" ? <ListaPrestamos /> : <Tipos />)}</Pestanas>
    </section>
  );
}

function ListaPrestamos() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [nuevo, setNuevo] = useState(false);
  const [abierto, setAbierto] = useState(0);
  const cliente = (id: number) => estado.clientes.find(c => c.id === id);
  const tipo = (id: number) => estado.tiposActivo.find(t => t.id === id)?.nombre;
  return (
    <>
      <Tabla
        filas={[...estado.prestamos].reverse()} clave={p => p.id} placeholder="Buscar por cliente, documento o envase"
        buscar={p => `${cliente(p.clienteId)?.nombre} ${cliente(p.clienteId)?.ci} ${cliente(p.clienteId)?.nit} ${tipo(p.tipoActivoId)} ${fecha(p.fecha)}`}
        filtros={[{ titulo: "Estado", opciones: [["vigente", "Vigente"], ["vencido", "Vencido"], ["cerrado", "Cerrado"]], cumple: (p, x) => estadoPrestamo(p) === x }]}
        accion={puede("prestamos.gestionar") && <Boton tipo="principal" onClick={() => setNuevo(true)}>+ Nuevo préstamo</Boton>}
        columnas={[
          { titulo: "Cliente", celda: p => <><strong>{cliente(p.clienteId)?.nombre}</strong><small>{cliente(p.clienteId)?.telefono}</small></> },
          { titulo: "Envase o equipo", celda: p => <>{tipo(p.tipoActivoId)}<small>Entregado el {fecha(p.fecha)}</small></> },
          { titulo: "Pendientes", numero: true, celda: p => <><strong>{pendientePrestamo(p)}</strong><small>de {p.cantidad}</small></> },
          { titulo: "Devolver hasta", celda: p => (p.plazo ? fecha(p.plazo) : "Sin plazo") },
          { titulo: "Estado", celda: p => <Insignia estado={estadoPrestamo(p)} /> },
          { titulo: "", celda: p => <Boton onClick={() => setAbierto(p.id)}>Ver préstamo</Boton> },
        ]}
      />
      {nuevo && (
        <Dialogo titulo="Nuevo préstamo" cerrar={() => setNuevo(false)}>
          <Formulario boton="Registrar entrega" cancelar={() => setNuevo(false)} guardar={async v => {
            await ejecutar("prestamos.crear", { clienteId: v.numero("cliente"), tipoActivoId: v.numero("tipo"), cantidad: v.numero("cantidad"), plazo: v.texto("plazo") });
            setNuevo(false);
            avisar("Préstamo registrado.");
          }}>
            <Lista titulo="Cliente" nombre="cliente" vacia="Elegir" opciones={estado.clientes.filter(c => c.estado === "activo").map(c => [c.id, `${c.nombre} · ${c.ci || c.nit}`])} />
            <Lista titulo="Envase o equipo" nombre="tipo" opciones={estado.tiposActivo.map(t => [t.id, `${t.nombre} · ${moneda(t.valor)}`])} />
            <Numero titulo="Cantidad" nombre="cantidad" valor={1} min={1} />
            <Texto titulo="Devolver hasta (opcional)" nombre="plazo" type="date" min={hoy()} />
          </Formulario>
        </Dialogo>
      )}
      {abierto > 0 && <DetallePrestamo prestamoId={abierto} cerrar={() => setAbierto(0)} />}
    </>
  );
}

function DetallePrestamo({ prestamoId, cerrar }: { prestamoId: number; cerrar: () => void }) {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [accion, setAccion] = useState<"devolver" | "cargar" | Cargo | null>(null);
  const prestamo = estado.prestamos.find(p => p.id === prestamoId)!;
  const pendiente = pendientePrestamo(prestamo);
  const saldo = (c: Cargo) => redondear(c.importe - sumar(c.pagos, p => p.importe));
  const volver = () => setAccion(null);
  const listo = (mensaje: string) => { volver(); avisar(mensaje); };

  if (accion === "devolver" || accion === "cargar") {
    const devolver = accion === "devolver";
    return (
      <Dialogo titulo={devolver ? "Registrar devolución" : "Cobrar unidades no devueltas"} cerrar={volver}>
        <Formulario boton={devolver ? "Confirmar devolución" : "Generar cargo"} cancelar={volver} peligro={!devolver} guardar={async v => {
          const datos = { prestamoId, cantidad: v.numero("cantidad") };
          if (devolver) await ejecutar("prestamos.devolver", { ...datos, condicion: v.texto("condicion") });
          else await ejecutar("prestamos.cargar", { ...datos, motivo: v.texto("motivo") });
          listo(devolver ? "Devolución registrada." : "Cargo generado.");
        }}>
          {!devolver && <p className={s.consecuencia}>Cada unidad genera un cargo de {moneda(prestamo.valorUnitario)} y deja de estar pendiente de devolución.</p>}
          <Numero titulo="Cantidad" nombre="cantidad" valor={pendiente} min={1} max={pendiente} />
          {devolver ? <Lista titulo="Estado en que se recibió" nombre="condicion" opciones={condiciones} /> : <Area titulo="Motivo" nombre="motivo" required />}
        </Formulario>
      </Dialogo>
    );
  }
  if (accion) {
    return (
      <Dialogo titulo="Cobrar cargo" cerrar={volver}>
        <Formulario boton="Registrar cobro" cancelar={volver} guardar={async v => {
          await ejecutar("prestamos.cobrarCargo", { prestamoId, cargoId: accion.id, importe: v.numero("importe"), medio: v.opcion<MedioPago>("medio") });
          listo("Cobro registrado.");
        }}>
          <Numero titulo="Importe (Bs)" nombre="importe" valor={saldo(accion)} decimales />
          <Lista titulo="Medio" nombre="medio" opciones={opcionesMedio.filter(([medio]) => medio !== "qr")} />
        </Formulario>
      </Dialogo>
    );
  }
  return (
    <Dialogo titulo={`Préstamo #${prestamo.id}`} cerrar={cerrar}>
      <Insignia estado={estadoPrestamo(prestamo)} />
      <Detalles datos={[
        ["Cliente", estado.clientes.find(c => c.id === prestamo.clienteId)?.nombre],
        ["Envase o equipo", estado.tiposActivo.find(t => t.id === prestamo.tipoActivoId)?.nombre],
        ["Entregados", prestamo.cantidad], ["Pendientes", String(pendiente)],
        ["Valor por unidad", moneda(prestamo.valorUnitario)], ["Devolver hasta", prestamo.plazo ? fecha(prestamo.plazo) : "Sin plazo"],
      ]} />
      <Seccion titulo="Devoluciones">
        <ul className={s.resumenLineas}>{prestamo.devoluciones.map((d, i) => <li key={i}><span>{d.cantidad} · {d.condicion}<small>{fechaHora(d.fecha)} · {d.responsable}</small></span></li>)}</ul>
        {!prestamo.devoluciones.length && <p>Sin devoluciones.</p>}
      </Seccion>
      {prestamo.cargos.length > 0 && (
        <Seccion titulo="Cargos de reposición">
          <ul className={s.resumenLineas}>{prestamo.cargos.map(c => (
            <li key={c.id}>
              <span>{c.cantidad} unidades · {moneda(c.importe)}<small>{c.motivo} · Saldo: {moneda(saldo(c))}</small></span>
              {saldo(c) > 0 ? puede("pagos.registrar") && <Boton onClick={() => setAccion(c)}>Cobrar</Boton> : <Insignia estado="pagado" />}
            </li>
          ))}</ul>
        </Seccion>
      )}
      {puede("prestamos.gestionar") && pendiente > 0 && (
        <footer>
          <Boton tipo="peligro" onClick={() => setAccion("cargar")}>No se devolvió</Boton>
          <Boton tipo="principal" onClick={() => setAccion("devolver")}>Registrar devolución</Boton>
        </footer>
      )}
    </Dialogo>
  );
}

function Tipos() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [editar, setEditar] = useState<TipoActivo | "nuevo" | null>(null);
  const tipo = editar === "nuevo" ? null : editar;
  return (
    <>
      <Tabla
        filas={estado.tiposActivo} clave={t => t.id}
        accion={puede("prestamos.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nuevo")}>+ Nuevo tipo</Boton>}
        columnas={[
          { titulo: "Envase o equipo", celda: t => <strong>{t.nombre}</strong> },
          { titulo: "Valor de reposición", numero: true, celda: t => moneda(t.valor) },
          { titulo: "", celda: t => puede("prestamos.gestionar") && <Boton onClick={() => setEditar(t)}>Editar</Boton> },
        ]}
      />
      {editar && (
        <Dialogo titulo={tipo ? "Editar tipo" : "Nuevo tipo"} cerrar={() => setEditar(null)}>
          <Formulario boton="Guardar" cancelar={() => setEditar(null)} guardar={async v => {
            await ejecutar("tiposActivo.guardar", { id: tipo?.id ?? 0, nombre: v.texto("nombre"), valor: v.numero("valor") });
            setEditar(null);
            avisar("Tipo guardado. Los préstamos anteriores conservan su valor.");
          }}>
            <Texto titulo="Nombre" nombre="nombre" valor={tipo?.nombre} required />
            <Numero titulo="Valor de reposición (Bs)" nombre="valor" valor={tipo?.valor} decimales />
          </Formulario>
        </Dialogo>
      )}
    </>
  );
}
