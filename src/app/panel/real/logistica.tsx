"use client";
import { useState } from "react";
import type { Punto } from "@/negocio/tipos";
import { mensajeError } from "@/lib/personal";
import { useApiPersonal } from "../acceso-api";
import Dialogo from "../dialogo";
import Mapa from "../gestion/mapa";
import {
  activoInactivo, Area, Boton, Confirmar, Formulario,
  Lista, Numero, Pestanas, Seccion, Tabla, Texto,
} from "../gestion/ui";
import { fecha, moneda } from "../gestion/textos";
import base from "../centro.module.css";
import s from "../gestion/gestion.module.css";
import { Estado, estado, useEnviar, useLista, useOpciones } from "./recurso";

type Zona = {
  zonaId: number;
  nombre: string;
  descripcion?: string | null;
  limites?: unknown;
  estado: string;
  costoEnvio?: number;
  tarifaActual?: { costo: number } | number;
  tarifas?: { tarifaId: number; costo: number; estado?: string }[];
};
type Vehiculo = { vehiculoId: number; placa: string; marca: string; modelo: string; capacidadCarga: number; estadoOperativo: string; vencimientoSoat?: string | null };
type Repartidor = {
  repartidorId: number;
  empleadoId: number;
  empleado?: string;
  nombre?: string;
  licencia: string;
  estado: string;
  asignacionActiva?: number | null;
  historialOperativo?: { asignacionId: number; vehiculoId: number; placa?: string; fechaInicio?: string; fechaFin?: string | null }[];
};
type Empleado = { empleadoId: number; nombres: string; apellidos: string };
type Entrega = {
  entregaId: number;
  pedidoClienteId?: number;
  pedidoId?: number;
  direccion?: string;
  pedido?: { destinoDireccion?: string; cliente?: string };
  estado: string;
};

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });

function parsearPoligono(raw: unknown): Punto[] {
  if (!raw) return [];
  try {
    const obj = typeof raw === "string" ? JSON.parse(raw) : raw;
    const ring = Array.isArray(obj) ? obj : obj?.coordinates?.[0];
    if (Array.isArray(ring)) {
      const pts = ring
        .filter((p: unknown) => Array.isArray(p) && p.length >= 2)
        .map((p: number[]) => ({ lat: Number(p[1]), lng: Number(p[0]) }));
      if (pts.length > 3 && pts[0].lat === pts[pts.length - 1].lat && pts[0].lng === pts[pts.length - 1].lng) {
        return pts.slice(0, -1);
      }
      return pts;
    }
  } catch {
    return [];
  }
  return [];
}

function serializarPoligono(puntos: Punto[]) {
  const anillo = puntos.length >= 3 ? [...puntos, puntos[0]] : puntos;
  return JSON.stringify({ type: "Polygon", coordinates: [anillo.map(p => [p.lng, p.lat])] });
}

/* ---------- Zonas y tarifas ---------- */

export function ZonasReal({ permisos }: { permisos: string[] }) {
  const enviar = useEnviar();
  const { filas, cargando, error, recargar } = useLista<Zona>("logistica/zonas", false);
  const [editar, setEditar] = useState<Zona | "nueva" | null>(null);
  const [puntos, setPuntos] = useState<Punto[]>([]);
  const [tarifaZona, setTarifaZona] = useState<Zona | null>(null);
  const [aviso, setAviso] = useState("");
  const gestionar = permisos.includes("logistica.gestionar");

  return (
    <section className={base.surface}>
      <Estado cargando={cargando} error={error} recargar={recargar} />
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      {!cargando && !error && (
        <Tabla
          filas={filas}
          clave={x => x.zonaId}
          buscar={x => `${x.nombre} ${x.descripcion ?? ""}`}
          vacio="No hay zonas de cobertura registradas."
          accion={gestionar && (
            <Boton tipo="principal" onClick={() => { setPuntos([]); setEditar("nueva"); }}>+ Nueva zona</Boton>
          )}
          columnas={[
            { titulo: "Zona", celda: x => <strong>{x.nombre}</strong> },
            { titulo: "Descripción", celda: x => x.descripcion || "—" },
            {
              titulo: "Tarifa",
              celda: x => {
                const vigente = x.tarifas?.find(tf => tf.estado === "activa") ?? x.tarifas?.[0];
                const t = x.tarifaActual ?? x.costoEnvio ?? vigente?.costo;
                return t === undefined || t === null ? "—" : moneda(typeof t === "object" ? t.costo : t);
              },
              numero: true,
            },
            { titulo: "Estado", celda: x => estado(x.estado) },
            {
              titulo: "",
              celda: x => gestionar && (
                <div className={base.actions}>
                  <Boton onClick={() => { setPuntos(parsearPoligono(x.limites)); setEditar(x); }}>Editar zona</Boton>
                  <Boton onClick={() => setTarifaZona(x)}>Nueva tarifa</Boton>
                </div>
              ),
            },
          ]}
        />
      )}

      {editar && (
        <Dialogo titulo={editar === "nueva" ? "Nueva zona de cobertura" : `Editar ${editar.nombre}`} cerrar={() => setEditar(null)}>
          <Formulario
            boton="Guardar zona"
            cancelar={() => setEditar(null)}
            guardar={async v => {
              if (puntos.length < 3) throw new Error("Marca al menos 3 puntos en el mapa para definir el polígono.");
              const body = {
                nombre: v.texto("nombre"),
                descripcion: v.texto("descripcion") || null,
                limites: serializarPoligono(puntos),
                estado: v.opcion("estado"),
              };
              if (editar === "nueva") {
                await enviar("POST", "logistica/zonas", body);
                setAviso("Zona creada.");
              } else {
                await enviar("PUT", `logistica/zonas/${editar.zonaId}`, body);
                setAviso("Zona actualizada.");
              }
              setEditar(null);
              recargar();
            }}
          >
            <Texto titulo="Nombre" nombre="nombre" valor={editar === "nueva" ? "" : editar.nombre} required />
            <Lista titulo="Estado" nombre="estado" valor={editar === "nueva" ? "activa" : editar.estado} opciones={[["activa", "Activa"], ["inactiva", "Inactiva"]]} />
            <Area titulo="Descripción" nombre="descripcion" valor={editar === "nueva" ? "" : (editar.descripcion ?? "")} />
            <div className={s.campoMapa}>
              <div>
                <strong>Vértices del polígono ({puntos.length})</strong>
                <div className={base.actions}>
                  <Boton onClick={() => setPuntos(p => p.slice(0, -1))} disabled={!puntos.length}>Deshacer</Boton>
                  <Boton onClick={() => setPuntos([])} disabled={!puntos.length}>Limpiar</Boton>
                </div>
              </div>
              <Mapa descripcion="Polígono de zona" puntos={puntos} zonas={puntos.length >= 3 ? [puntos] : []} elegir={p => setPuntos(prev => [...prev, p])} />
            </div>
          </Formulario>
        </Dialogo>
      )}

      {tarifaZona && (
        <Dialogo titulo={`Tarifa para ${tarifaZona.nombre}`} cerrar={() => setTarifaZona(null)}>
          <Formulario
            boton="Guardar tarifa"
            cancelar={() => setTarifaZona(null)}
            guardar={async v => {
              await enviar("POST", "logistica/tarifas", {
                zonaId: tarifaZona.zonaId,
                costo: v.numero("costo"),
                fechaInicio: v.texto("fechaInicio"),
                fechaFin: v.texto("fechaFin") || null,
                estado: v.opcion("estado"),
              });
              setTarifaZona(null);
              setAviso("Tarifa registrada.");
              recargar();
            }}
          >
            <Numero titulo="Costo (Bs)" nombre="costo" valor={15} decimales />
            <Texto titulo="Fecha inicio" nombre="fechaInicio" type="date" valor={hoy()} required />
            <Texto titulo="Fecha fin (opcional)" nombre="fechaFin" type="date" />
            <Lista titulo="Estado" nombre="estado" valor="activa" opciones={[["activa", "Activa"], ["inactiva", "Inactiva"]]} />
          </Formulario>
        </Dialogo>
      )}
    </section>
  );
}

/* ---------- Vehículos, repartidores y asignaciones ---------- */

export function VehiculosReal({ permisos }: { permisos: string[] }) {
  const enviar = useEnviar();
  const vehQ = useLista<Vehiculo>("logistica/vehiculos", false);
  const repQ = useLista<Repartidor>("logistica/repartidores", false);
  const [editVeh, setEditVeh] = useState<Vehiculo | "nuevo" | null>(null);
  const [editRep, setEditRep] = useState<Repartidor | "nuevo" | null>(null);
  const [cerrarId, setCerrarId] = useState("");
  const [aviso, setAviso] = useState("");
  const gestionar = permisos.includes("logistica.gestionar");

  return (
    <section className={base.surface}>
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      <Pestanas opciones={["Vehículos", "Repartidores", "Asignaciones"]}>
        {p => {
          if (p === "Vehículos") {
            return (
              <>
                <Estado cargando={vehQ.cargando} error={vehQ.error} recargar={vehQ.recargar} />
                {!vehQ.cargando && !vehQ.error && (
                  <Tabla
                    filas={vehQ.filas}
                    clave={x => x.vehiculoId}
                    buscar={x => `${x.placa} ${x.marca} ${x.modelo}`}
                    vacio="Sin vehículos registrados."
                    accion={gestionar && <Boton tipo="principal" onClick={() => setEditVeh("nuevo")}>+ Nuevo vehículo</Boton>}
                    columnas={[
                      { titulo: "Placa", celda: x => <strong>{x.placa}</strong> },
                      { titulo: "Marca / Modelo", celda: x => `${x.marca} ${x.modelo}` },
                      { titulo: "Carga (kg)", celda: x => x.capacidadCarga, numero: true },
                      { titulo: "SOAT", celda: x => fecha(x.vencimientoSoat) },
                      { titulo: "Estado", celda: x => estado(x.estadoOperativo) },
                      { titulo: "", celda: x => gestionar && <Boton onClick={() => setEditVeh(x)}>Editar</Boton> },
                    ]}
                  />
                )}
              </>
            );
          }
          if (p === "Repartidores") {
            return (
              <>
                <Estado cargando={repQ.cargando} error={repQ.error} recargar={repQ.recargar} />
                {!repQ.cargando && !repQ.error && (
                  <Tabla
                    filas={repQ.filas}
                    clave={x => x.repartidorId}
                    buscar={x => `${x.empleado ?? x.nombre ?? ""} ${x.licencia}`}
                    vacio="Sin repartidores registrados."
                    accion={gestionar && <Boton tipo="principal" onClick={() => setEditRep("nuevo")}>+ Nuevo repartidor</Boton>}
                    columnas={[
                      { titulo: "Repartidor", celda: x => <strong>{x.empleado ?? x.nombre ?? `Empleado #${x.empleadoId}`}</strong> },
                      { titulo: "Licencia", celda: x => x.licencia },
                      { titulo: "Estado", celda: x => estado(x.estado) },
                      { titulo: "", celda: x => gestionar && <Boton onClick={() => setEditRep(x)}>Editar</Boton> },
                    ]}
                  />
                )}
              </>
            );
          }
          return gestionar ? (
            <div className={s.dosColumnas}>
              <Seccion titulo="Asignar vehículo a repartidor">
                <Formulario
                  boton="Crear asignación"
                  guardar={async v => {
                    const res = await enviar<{ asignacionId?: number }>("POST", "logistica/asignaciones", {
                      vehiculoId: Number(v.texto("vehiculoId")),
                      repartidorId: Number(v.texto("repartidorId")),
                      fechaInicio: new Date().toISOString(),
                    });
                    setAviso(`Asignación #${res?.asignacionId ?? ""} creada.`);
                  }}
                >
                  <Lista titulo="Vehículo" nombre="vehiculoId" vacia="Elegir" opciones={vehQ.filas.map(v => [v.vehiculoId, `${v.placa} · ${v.marca}`])} />
                  <Lista titulo="Repartidor" nombre="repartidorId" vacia="Elegir" opciones={repQ.filas.map(r => [r.repartidorId, r.empleado ?? r.nombre ?? `Repartidor #${r.repartidorId}`])} />
                </Formulario>
              </Seccion>
              <Seccion titulo="Asignaciones activas / cerrar">
                <ul className={s.resumenLineas} style={{ marginBottom: 14 }}>
                  {repQ.filas.filter(r => r.asignacionActiva).map(r => {
                    const actual = r.historialOperativo?.find(h => h.asignacionId === r.asignacionActiva);
                    return (
                      <li key={r.repartidorId}>
                        <span>
                          <b>#{r.asignacionActiva} · {r.empleado ?? r.nombre ?? `Repartidor #${r.repartidorId}`}</b>
                          {actual?.placa && <small>Vehículo {actual.placa}</small>}
                        </span>
                        <Boton
                          tipo="peligro"
                          onClick={async () => {
                            await enviar("POST", `logistica/asignaciones/${r.asignacionActiva}/cerrar`);
                            setAviso(`Asignación #${r.asignacionActiva} cerrada.`);
                            repQ.recargar();
                            vehQ.recargar();
                          }}
                        >
                          Cerrar
                        </Boton>
                      </li>
                    );
                  })}
                  {!repQ.filas.some(r => r.asignacionActiva) && <li>Sin asignaciones activas.</li>}
                </ul>
                <div className={base.form}>
                  <label>O cerrar por ID<input type="number" min={1} value={cerrarId} onChange={e => setCerrarId(e.target.value)} /></label>
                  <Boton
                    tipo="peligro"
                    disabled={!cerrarId}
                    onClick={async () => {
                      await enviar("POST", `logistica/asignaciones/${cerrarId}/cerrar`);
                      setAviso(`Asignación #${cerrarId} cerrada.`);
                      setCerrarId("");
                      repQ.recargar();
                      vehQ.recargar();
                    }}
                  >
                    Cerrar asignación
                  </Boton>
                </div>
              </Seccion>
            </div>
          ) : <p>Requiere permiso logistica.gestionar.</p>;
        }}
      </Pestanas>

      {editVeh && (
        <Dialogo titulo={editVeh === "nuevo" ? "Nuevo vehículo" : `Editar ${editVeh.placa}`} cerrar={() => setEditVeh(null)}>
          <Formulario
            boton="Guardar vehículo"
            cancelar={() => setEditVeh(null)}
            guardar={async v => {
              const body = {
                placa: v.texto("placa"),
                marca: v.texto("marca"),
                modelo: v.texto("modelo"),
                capacidadCarga: v.numero("capacidadCarga"),
                estadoOperativo: v.opcion("estadoOperativo"),
                vencimientoSoat: v.texto("vencimientoSoat") || null,
              };
              if (editVeh === "nuevo") {
                await enviar("POST", "logistica/vehiculos", body);
                setAviso("Vehículo registrado.");
              } else {
                await enviar("PUT", `logistica/vehiculos/${editVeh.vehiculoId}`, body);
                setAviso("Vehículo actualizado.");
              }
              setEditVeh(null);
              vehQ.recargar();
            }}
          >
            <Texto titulo="Placa" nombre="placa" valor={editVeh === "nuevo" ? "" : editVeh.placa} required />
            <Texto titulo="Marca" nombre="marca" valor={editVeh === "nuevo" ? "" : editVeh.marca} required />
            <Texto titulo="Modelo" nombre="modelo" valor={editVeh === "nuevo" ? "" : editVeh.modelo} required />
            <Numero titulo="Capacidad (kg)" nombre="capacidadCarga" valor={editVeh === "nuevo" ? 800 : editVeh.capacidadCarga} decimales />
            <Lista titulo="Estado operativo" nombre="estadoOperativo" valor={editVeh === "nuevo" ? "operativo" : editVeh.estadoOperativo} opciones={[["operativo", "Operativo"], ["mantenimiento", "Mantenimiento"], ["inactivo", "Inactivo"]]} />
            <Texto titulo="Vencimiento SOAT" nombre="vencimientoSoat" type="date" valor={editVeh === "nuevo" ? "2027-12-31" : (editVeh.vencimientoSoat ?? "").slice(0, 10)} />
          </Formulario>
        </Dialogo>
      )}

      {editRep && (
        <ModalRepartidor
          editRep={editRep}
          cerrar={() => setEditRep(null)}
          listo={m => { setEditRep(null); setAviso(m); repQ.recargar(); }}
        />
      )}
    </section>
  );
}

function ModalRepartidor({ editRep, cerrar, listo }: { editRep: Repartidor | "nuevo"; cerrar: () => void; listo: (m: string) => void }) {
  const enviar = useEnviar();
  const empleados = useOpciones<Empleado>("empleados", x => x.empleadoId, x => `${x.nombres} ${x.apellidos}`);
  return (
    <Dialogo titulo={editRep === "nuevo" ? "Nuevo repartidor" : "Editar repartidor"} cerrar={cerrar}>
      <Formulario
        boton="Guardar repartidor"
        cancelar={cerrar}
        guardar={async v => {
          const body = { empleadoId: Number(v.texto("empleadoId")), licencia: v.texto("licencia"), estado: v.opcion("estado") };
          if (editRep === "nuevo") {
            await enviar("POST", "logistica/repartidores", body);
            listo("Repartidor registrado.");
          } else {
            await enviar("PUT", `logistica/repartidores/${editRep.repartidorId}`, body);
            listo("Repartidor actualizado.");
          }
        }}
      >
        {empleados.length ? (
          <Lista titulo="Empleado" nombre="empleadoId" valor={editRep === "nuevo" ? "" : editRep.empleadoId} vacia="Elegir" opciones={empleados} />
        ) : (
          <Numero titulo="Empleado ID" nombre="empleadoId" valor={editRep === "nuevo" ? 1 : editRep.empleadoId} min={1} />
        )}
        <Texto titulo="Licencia" nombre="licencia" valor={editRep === "nuevo" ? "" : editRep.licencia} required />
        <Lista titulo="Estado" nombre="estado" valor={editRep === "nuevo" ? "activo" : editRep.estado} opciones={activoInactivo} />
      </Formulario>
    </Dialogo>
  );
}

/* ---------- Reparto: recorridos, carga, cierre, entregas y pedidos ---------- */

export function RepartoReal({ permisos }: { permisos: string[] }) {
  const [aviso, setAviso] = useState("");
  const tabs = [
    ...(permisos.includes("logistica.leer") || permisos.includes("logistica.gestionar") ? ["Recorridos"] : []),
    ...(permisos.includes("reparto.ejecutar") ? ["Mis entregas"] : []),
    ...(permisos.includes("pedidos.gestionar") ? ["Pedidos web"] : []),
  ];

  return (
    <section className={base.surface}>
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      <Pestanas opciones={tabs}>
        {activa => {
          if (activa === "Mis entregas") return <TabMisEntregas gestionar={permisos.includes("logistica.gestionar")} avisar={setAviso} />;
          if (activa === "Pedidos web") return <TabPedidosWeb avisar={setAviso} />;
          return <TabRecorridos gestionar={permisos.includes("logistica.gestionar")} avisar={setAviso} />;
        }}
      </Pestanas>
    </section>
  );
}

function TabRecorridos({ gestionar, avisar }: { gestionar: boolean; avisar: (m: string) => void }) {
  const api = useApiPersonal();
  const enviar = useEnviar();
  const [recorridoId, setRecorridoId] = useState<number | null>(null);
  const [consultaId, setConsultaId] = useState("");
  const [recorrido, setRecorrido] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  async function cargar(id: number) {
    setError("");
    try {
      const r = await api<Record<string, unknown>>(`logistica/recorridos/${id}`);
      setRecorrido(r);
      setRecorridoId(id);
    } catch (e) { setError(mensajeError(e)); }
  }

  return (
    <>
      {error && <p className={base.error} role="alert">{error}</p>}
      <div className={s.dosColumnas}>
        {gestionar && (
          <Seccion titulo="Nuevo recorrido">
            <Formulario
              boton="Crear recorrido"
              guardar={async v => {
                const res = await enviar<{ recorridoId?: number }>("POST", "logistica/recorridos", {
                  asignacionId: v.numero("asignacionId"),
                  fecha: v.texto("fecha"),
                  puntoSalida: v.texto("puntoSalida"),
                  latitudSalida: v.numero("latitud"),
                  longitudSalida: v.numero("longitud"),
                });
                const rid = res?.recorridoId;
                avisar(`Recorrido #${rid ?? ""} creado.`);
                if (rid) await cargar(rid);
              }}
            >
              <Numero titulo="Asignación ID" nombre="asignacionId" valor={1} min={1} />
              <Texto titulo="Fecha" nombre="fecha" type="date" valor={hoy()} required />
              <Texto titulo="Punto salida" nombre="puntoSalida" valor="Planta Bajo Cero" required />
              <Numero titulo="Latitud" nombre="latitud" valor={-16.5} decimales />
              <Numero titulo="Longitud" nombre="longitud" valor={-68.13} decimales />
            </Formulario>
          </Seccion>
        )}

        <Seccion titulo="Consultar recorrido">
          <form className={base.filters} onSubmit={e => { e.preventDefault(); const n = Number(consultaId); if (n > 0) void cargar(n); }}>
            <label>ID recorrido<input type="number" min={1} value={consultaId} onChange={e => setConsultaId(e.target.value)} /></label>
            <button className={base.button}>Consultar</button>
          </form>
          {recorrido && (
            <pre style={{ fontSize: 12, overflow: "auto", maxHeight: 260, padding: 12, borderRadius: 8, background: "var(--panel-bg-subtle)" }}>
              {JSON.stringify(recorrido, null, 2)}
            </pre>
          )}
        </Seccion>
      </div>

      {gestionar && recorridoId !== null && (
        <div className={s.dosColumnas} style={{ marginTop: 18 }}>
          <Seccion titulo={`Asignar pedidos al recorrido #${recorridoId}`}>
            <Formulario
              boton="Asignar pedidos"
              guardar={async v => {
                const pedidoIds = v.texto("pedidoIds").split(",").map(x => Number(x.trim())).filter(n => n > 0);
                await enviar("POST", `logistica/recorridos/${recorridoId}/pedidos`, { pedidoIds, optimizarOrden: v.marcado("optimizarOrden") });
                avisar("Pedidos asignados al recorrido.");
                await cargar(recorridoId);
              }}
            >
              <Texto titulo="IDs de pedido (comas)" nombre="pedidoIds" placeholder="1, 2" required />
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input type="checkbox" name="optimizarOrden" defaultChecked />
                Optimizar orden automáticamente
              </label>
            </Formulario>
          </Seccion>

          <Seccion titulo="Confirmar carga y cierre">
            <Formulario
              boton="Confirmar carga"
              guardar={async v => {
                await enviar("POST", `logistica/recorridos/${recorridoId}/carga`, {
                  lineas: [{ loteId: v.numero("loteId"), formatoId: v.numero("formatoId"), cantidad: v.numero("cantidad") }],
                });
                avisar("Carga confirmada.");
                await cargar(recorridoId);
              }}
            >
              <Numero titulo="Lote ID" nombre="loteId" valor={1} min={1} />
              <Numero titulo="Formato ID" nombre="formatoId" valor={1} min={1} />
              <Numero titulo="Cantidad" nombre="cantidad" valor={1} min={1} />
            </Formulario>

            <Formulario
              boton="Cerrar recorrido"
              guardar={async v => {
                await enviar("POST", `logistica/recorridos/${recorridoId}/cierre`, {
                  lineas: [{
                    loteId: v.numero("loteId"),
                    formatoId: v.numero("formatoId"),
                    entregados: v.numero("entregados"),
                    retornados: v.numero("retornados"),
                    perdidos: v.numero("perdidos"),
                    justificacion: null,
                    destinoAlmacenamientoId: null,
                  }],
                });
                avisar("Recorrido cerrado.");
                await cargar(recorridoId);
              }}
            >
              <Numero titulo="Lote ID" nombre="loteId" valor={1} min={1} />
              <Numero titulo="Formato ID" nombre="formatoId" valor={1} min={1} />
              <Numero titulo="Entregados" nombre="entregados" valor={1} />
              <Numero titulo="Retornados" nombre="retornados" valor={0} />
              <Numero titulo="Perdidos" nombre="perdidos" valor={0} />
            </Formulario>
          </Seccion>
        </div>
      )}
    </>
  );
}

function TabMisEntregas({ gestionar, avisar }: { gestionar: boolean; avisar: (m: string) => void }) {
  const enviar = useEnviar();
  const { filas, cargando, error, recargar } = useLista<Entrega>("reparto/entregas/mias", false);
  const [fallaId, setFallaId] = useState<number | null>(null);

  return (
    <>
      <Estado cargando={cargando} error={error} recargar={recargar} />
      {!cargando && !error && (
        <Tabla
          filas={filas}
          clave={x => x.entregaId}
          vacio="No tienes entregas asignadas."
          columnas={[
            { titulo: "Entrega", celda: x => `#${x.entregaId}` },
            { titulo: "Pedido", celda: x => `#${x.pedidoClienteId ?? x.pedidoId ?? "—"}` },
            { titulo: "Dirección", celda: x => x.direccion ?? x.pedido?.destinoDireccion ?? "—" },
            { titulo: "Estado", celda: x => estado(x.estado) },
            {
              titulo: "",
              celda: x => (
                <div className={base.actions}>
                  {x.estado === "asignada" && (
                    <Boton onClick={async () => { await enviar("POST", `reparto/entregas/${x.entregaId}/estado`, { estado: "en_camino", observacion: "Ruta iniciada" }); avisar("Entrega en camino."); recargar(); }}>En camino</Boton>
                  )}
                  {["asignada", "en_camino", "en_atencion"].includes(x.estado) && (
                    <>
                      <Boton tipo="principal" onClick={async () => { await enviar("POST", `reparto/entregas/${x.entregaId}/confirmar`, { observacion: "Entregado" }); avisar("Entrega confirmada."); recargar(); }}>Confirmar</Boton>
                      <Boton tipo="peligro" onClick={() => setFallaId(x.entregaId)}>Fallida</Boton>
                    </>
                  )}
                  {x.estado === "fallida" && gestionar && (
                    <Boton onClick={async () => { await enviar("POST", `reparto/entregas/${x.entregaId}/resolver`, { numeroIntento: 1, decision: "reprogramar" }); avisar("Reprogramada."); recargar(); }}>Reprogramar</Boton>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}
      {fallaId !== null && (
        <Confirmar
          titulo={`Intento fallido #${fallaId}`}
          detalle="Se registrará el intento fallido de entrega."
          boton="Registrar falla"
          peligro
          motivo="Motivo"
          cerrar={() => setFallaId(null)}
          aceptar={async motivo => {
            await enviar("POST", `reparto/entregas/${fallaId}/fallida`, { motivo });
            avisar("Intento fallido registrado.");
            recargar();
          }}
        />
      )}
    </>
  );
}

function TabPedidosWeb({ avisar }: { avisar: (m: string) => void }) {
  const api = useApiPersonal();
  const enviar = useEnviar();
  const [pedidoId, setPedidoId] = useState("");
  const [pedido, setPedido] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  async function consultar(id: number) {
    setError("");
    try {
      setPedido(await api<Record<string, unknown>>(`pedidos/${id}`));
    } catch (e) { setError(mensajeError(e)); }
  }

  return (
    <>
      <form className={base.filters} onSubmit={e => { e.preventDefault(); const n = Number(pedidoId); if (n > 0) void consultar(n); }}>
        <label>Consultar pedido por ID<input type="number" min={1} value={pedidoId} onChange={e => setPedidoId(e.target.value)} /></label>
        <button className={base.button}>Buscar</button>
      </form>
      {error && <p className={base.error} role="alert">{error}</p>}
      {pedido && (
        <Seccion titulo={`Pedido #${String(pedido.pedidoClienteId ?? pedido.pedidoId ?? pedidoId)}`}>
          <pre style={{ fontSize: 12, overflow: "auto", maxHeight: 240, padding: 12, borderRadius: 8, background: "var(--panel-bg-subtle)" }}>
            {JSON.stringify(pedido, null, 2)}
          </pre>
          <div className={base.actions}>
            {["en_preparacion", "pendiente_reparto", "listo_retiro"].map(est => (
              <Boton key={est} onClick={async () => {
                const id = Number(pedido.pedidoClienteId ?? pedido.pedidoId ?? pedidoId);
                await enviar("POST", `pedidos/${id}/estado`, { estado: est });
                avisar(`Pedido actualizado a ${est}.`);
                await consultar(id);
              }}>
                Pasar a {est.replace("_", " ")}
              </Boton>
            ))}
            <Boton tipo="principal" onClick={async () => {
              const id = Number(pedido.pedidoClienteId ?? pedido.pedidoId ?? pedidoId);
              await enviar("POST", `pedidos/${id}/retiro`);
              avisar("Retiro registrado.");
              await consultar(id);
            }}>
              Registrar retiro en local
            </Boton>
          </div>
        </Seccion>
      )}
    </>
  );
}
