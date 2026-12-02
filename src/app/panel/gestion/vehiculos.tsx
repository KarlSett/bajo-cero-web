"use client";
import { useState } from "react";
import { impedimentoVehiculo } from "@/negocio/acciones/reparto";
import type { EstadoRegistro, Repartidor, Vehiculo } from "@/negocio/tipos";
import { hoy, sumarDias } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { useNegocio } from "./contexto";
import { fecha, fechaHora, numero } from "./textos";
import { activoInactivo, Boton, Confirmar, Formulario, Insignia, Lista, Numero, Pestanas, Tabla, Texto } from "./ui";
import s from "./gestion.module.css";

const estadoSoat = (v: Vehiculo) => {
  if (v.soat < hoy()) return "vencido";
  return v.soat <= sumarDias(hoy(), 30) ? "por-vencer" : "vigente";
};
const textosSoat = { vigente: "SOAT vigente", "por-vencer": "SOAT por vencer", vencido: "SOAT vencido" };
const tonos = { vigente: "activo", "por-vencer": "parcial", vencido: "vencido" };

export default function Vehiculos() {
  return (
    <section className={base.surface}>
      <Pestanas opciones={["Vehículos", "Repartidores", "Historial de asignaciones"]}>
        {activa => ({ Vehículos: <Flota />, Repartidores: <Repartidores />, "Historial de asignaciones": <Asignaciones /> })[activa]}
      </Pestanas>
    </section>
  );
}

function Flota() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [editar, setEditar] = useState<Vehiculo | "nuevo" | null>(null);
  const [asignar, setAsignar] = useState<Vehiculo | null>(null);
  const [liberar, setLiberar] = useState(0);
  const gestiona = puede("vehiculos.gestionar");
  const asignacion = (v: Vehiculo) => estado.asignaciones.find(a => a.vehiculoId === v.id && !a.fin);
  const repartidor = (id?: number) => estado.repartidores.find(r => r.id === id)?.nombre;
  const libres = estado.repartidores.filter(r => r.estado === "activo" && !estado.asignaciones.some(a => a.repartidorId === r.id && !a.fin));
  return (
    <>
      <div className={s.indicadores}>
        <div><strong>{estado.vehiculos.length}</strong><span>Vehículos</span></div>
        {Object.entries(textosSoat).map(([clave, texto]) => <div key={clave}><strong>{estado.vehiculos.filter(v => estadoSoat(v) === clave).length}</strong><span>{texto}</span></div>)}
      </div>
      <Tabla
        filas={estado.vehiculos} clave={v => v.id} placeholder="Buscar por placa, marca, modelo o tipo" buscar={v => `${v.placa} ${v.marca} ${v.modelo} ${v.tipo}`}
        filtros={[
          { titulo: "SOAT", opciones: Object.entries(textosSoat), cumple: (v, x) => estadoSoat(v) === x },
          { titulo: "Repartidor", opciones: [["si", "Asignado"], ["no", "Sin asignar"]], cumple: (v, x) => !!asignacion(v) === (x === "si") },
        ]}
        accion={gestiona && <Boton tipo="principal" onClick={() => setEditar("nuevo")}>+ Nuevo vehículo</Boton>}
        columnas={[
          { titulo: "Vehículo", celda: v => <><strong>{v.placa}</strong><small>{v.marca} {v.modelo} · {v.tipo}</small></> },
          { titulo: "Capacidad", numero: true, celda: v => <>{numero(v.capacidad)} kg<small>{numero(v.kilometraje)} km</small></> },
          { titulo: "SOAT", celda: v => <><Insignia estado={tonos[estadoSoat(v)]}>{textosSoat[estadoSoat(v)]}</Insignia><small>{fecha(v.soat)}</small></> },
          { titulo: "Estado", celda: v => <Insignia estado={v.estado} /> },
          { titulo: "Repartidor", celda: v => repartidor(asignacion(v)?.repartidorId) ?? "Sin asignar" },
          { titulo: "", celda: v => gestiona && (
            <div className={base.actions}>
              <Boton onClick={() => setEditar(v)}>Editar</Boton>
              {asignacion(v)
                ? <Boton onClick={() => setLiberar(asignacion(v)!.id)}>Quitar repartidor</Boton>
                : <Boton tipo="principal" disabled={!!impedimentoVehiculo(v) || !libres.length} title={impedimentoVehiculo(v) || (libres.length ? undefined : "No hay repartidores libres")} onClick={() => setAsignar(v)}>Asignar</Boton>}
            </div>
          ) },
        ]}
      />
      {editar && <EditarVehiculo vehiculo={editar === "nuevo" ? null : editar} cerrar={() => setEditar(null)} />}
      {asignar && (
        <Dialogo titulo={`Asignar ${asignar.placa}`} cerrar={() => setAsignar(null)}>
          <Formulario boton="Asignar vehículo" cancelar={() => setAsignar(null)} guardar={async v => {
            await ejecutar("vehiculos.asignar", { vehiculoId: asignar.id, repartidorId: v.numero("repartidor") });
            setAsignar(null);
            avisar("Vehículo asignado.");
          }}>
            <Lista titulo="Repartidor" nombre="repartidor" opciones={libres.map(r => [r.id, `${r.nombre} · ${r.zona}`])} ayuda="Solo aparecen repartidores activos y sin vehículo." />
          </Formulario>
        </Dialogo>
      )}
      {liberar > 0 && <Confirmar titulo="Quitar repartidor" boton="Finalizar asignación" peligro cerrar={() => setLiberar(0)}
        detalle="El vehículo quedará libre y la asignación seguirá en el historial."
        aceptar={async () => { await ejecutar("vehiculos.liberar", { asignacionId: liberar }); avisar("Asignación finalizada."); }} />}
    </>
  );
}

function EditarVehiculo({ vehiculo: v, cerrar }: { vehiculo: Vehiculo | null; cerrar: () => void }) {
  const { ejecutar, avisar } = useNegocio();
  return (
    <Dialogo titulo={v ? "Editar vehículo" : "Nuevo vehículo"} cerrar={cerrar}>
      <Formulario boton="Guardar vehículo" cancelar={cerrar} guardar={async f => {
        await ejecutar("vehiculos.guardar", {
          id: v?.id ?? 0, placa: f.texto("placa"), marca: f.texto("marca"), modelo: f.texto("modelo"), tipo: f.texto("tipo"),
          capacidad: f.numero("capacidad"), kilometraje: f.numero("kilometraje"), soat: f.texto("soat"), estado: f.opcion<Vehiculo["estado"]>("estado"),
        });
        cerrar();
        avisar("Vehículo guardado.");
      }}>
        <Texto titulo="Placa" nombre="placa" valor={v?.placa} required maxLength={15} />
        <Lista titulo="Tipo" nombre="tipo" valor={v?.tipo} opciones={["Camioneta", "Furgoneta", "Camión", "Moto", "Sedán", "SUV", "Otro"].map(t => [t, t] as const)} />
        <Texto titulo="Marca" nombre="marca" valor={v?.marca} required />
        <Texto titulo="Modelo" nombre="modelo" valor={v?.modelo} required />
        <Numero titulo="Capacidad de carga (kg)" nombre="capacidad" valor={v?.capacidad} decimales />
        <Numero titulo="Kilometraje" nombre="kilometraje" valor={v?.kilometraje ?? 0} decimales />
        <Texto titulo="Vencimiento del SOAT" nombre="soat" type="date" valor={v?.soat} required />
        <Lista titulo="Estado" nombre="estado" valor={v?.estado ?? "operativo"} opciones={[["operativo", "Operativo"], ["mantenimiento", "En mantenimiento"], ["inactivo", "Inactivo"]]} />
      </Formulario>
    </Dialogo>
  );
}

function Repartidores() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [editar, setEditar] = useState<Repartidor | "nuevo" | null>(null);
  const r = editar === "nuevo" ? null : editar;
  const placa = (id: number) => estado.vehiculos.find(v => v.id === estado.asignaciones.find(a => a.repartidorId === id && !a.fin)?.vehiculoId)?.placa;
  const libres = estado.empleados.filter(e => e.empleadoId === r?.empleadoId || (e.estado === "activo" && !estado.repartidores.some(x => x.empleadoId === e.empleadoId)));
  return (
    <>
      <Tabla
        filas={estado.repartidores} clave={x => x.id} placeholder="Buscar por nombre, licencia o zona" buscar={x => `${x.nombre} ${x.licencia} ${x.zona} ${x.telefono}`}
        filtros={[{ titulo: "Estado", opciones: activoInactivo, cumple: (x, valor) => x.estado === valor }]}
        accion={puede("vehiculos.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nuevo")}>+ Nuevo repartidor</Boton>}
        columnas={[
          { titulo: "Repartidor", celda: x => <><strong>{x.nombre}</strong><small>{x.telefono}</small></> },
          { titulo: "Licencia", celda: x => x.licencia },
          { titulo: "Zona habitual", celda: x => x.zona || "—" },
          { titulo: "Vehículo", celda: x => placa(x.id) ?? "Sin vehículo" },
          { titulo: "Estado", celda: x => <Insignia estado={x.estado} /> },
          { titulo: "", celda: x => puede("vehiculos.gestionar") && <Boton onClick={() => setEditar(x)}>Editar</Boton> },
        ]}
      />
      {editar && (
        <Dialogo titulo={r ? "Editar repartidor" : "Nuevo repartidor"} cerrar={() => setEditar(null)}>
          <Formulario boton="Guardar repartidor" cancelar={() => setEditar(null)} guardar={async v => {
            await ejecutar("repartidores.guardar", {
              id: r?.id ?? 0, empleadoId: v.numero("empleado"), nombre: "", telefono: v.texto("telefono"),
              licencia: v.texto("licencia"), zona: v.texto("zona"), estado: v.opcion<EstadoRegistro>("estado"),
            });
            setEditar(null);
            avisar("Repartidor guardado.");
          }}>
            <Lista titulo="Empleado" nombre="empleado" valor={r?.empleadoId} opciones={libres.map(e => [e.empleadoId, `${e.nombres} ${e.apellidos}`])} ayuda="Cada empleado se registra una sola vez." />
            <Texto titulo="Número de licencia" nombre="licencia" valor={r?.licencia} required />
            <Texto titulo="Teléfono" nombre="telefono" valor={r?.telefono} type="tel" required />
            <Texto titulo="Zona habitual (opcional)" nombre="zona" valor={r?.zona} />
            <Lista titulo="Estado" nombre="estado" valor={r?.estado ?? "activo"} opciones={activoInactivo} ayuda="Tener vehículo no cambia este estado." />
          </Formulario>
        </Dialogo>
      )}
    </>
  );
}

function Asignaciones() {
  const { estado } = useNegocio();
  const placa = (id: number) => estado.vehiculos.find(v => v.id === id)?.placa;
  const nombre = (id: number) => estado.repartidores.find(r => r.id === id)?.nombre;
  return (
    <Tabla
      filas={[...estado.asignaciones].reverse()} clave={a => a.id} placeholder="Buscar por placa o repartidor" buscar={a => `${placa(a.vehiculoId)} ${nombre(a.repartidorId)}`}
      columnas={[
        { titulo: "Vehículo", celda: a => <strong>{placa(a.vehiculoId)}</strong> },
        { titulo: "Repartidor", celda: a => nombre(a.repartidorId) },
        { titulo: "Inicio", celda: a => fechaHora(a.inicio) },
        { titulo: "Fin", celda: a => (a.fin ? fechaHora(a.fin) : <Insignia estado="vigente" />) },
      ]}
    />
  );
}
