"use client";
import { useEffect, useState } from "react";
import type { Punto } from "@/negocio/tipos";
import { mensajeError } from "@/lib/personal";
import { useApiPersonal } from "../acceso-api";
import Dialogo from "../dialogo";
import Mapa from "../gestion/mapa";
import {
  activoInactivo, Area, Boton, Confirmar, Detalles, Formulario,
  Lista, Numero, Pestanas, Seccion, Tabla, Texto,
} from "../gestion/ui";
import { fecha, fechaHora, moneda, numero } from "../gestion/textos";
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
  recorridoId?: number | null;
  ordenParada?: number | null;
  pedidoClienteId?: number;
  pedidoId?: number;
  direccion?: string;
  pedido?: {
    clienteId?: number;
    cliente?: string;
    destinoDireccion?: string;
    destinoLatitud?: number | null;
    destinoLongitud?: number | null;
    contactoRecepcion?: string | null;
    telefonoRecepcion?: string | null;
    referencias?: string | null;
    modalidad?: string;
    lineas?: { producto?: string; formato?: string; cantidadPaquetes?: number }[];
    ventaId?: number | null;
    saldo?: number | null;
  };
  estado: string;
};
type VentaPedido = {
  ventaId: number;
  clienteId?: number;
  cliente?: string | null;
  pedidoClienteId?: number | null;
  fecha: string;
  costoEnvio?: number;
  total: number;
  saldo: number;
  estado: string;
  estadoPago: string;
};
type PedidoResumen = {
  pedidoClienteId: number;
  clienteId?: number;
  cliente?: string | null;
  fecha: string;
  direccion?: string | null;
  modalidad?: string | null;
  estadoPedido?: string | null;
  costoEnvio?: number;
  total: number;
  estadoVenta?: string | null;
  estadoPago?: string | null;
};
type PedidoDetalle = {
  pedidoClienteId?: number;
  pedidoId?: number;
  clienteId?: number;
  cliente?: string | null;
  fechaPedido?: string;
  modalidad?: string;
  estado: string;
  direccion?: string | null;
  referencias?: string | null;
  contactoRecepcion?: string | null;
  telefonoRecepcion?: string | null;
  destinoLatitud?: number | null;
  destinoLongitud?: number | null;
  costoEnvio?: number;
  subtotal?: number;
  descuento?: number;
  total?: number;
  ventaId?: number | null;
  metodoPago?: string | null;
  observaciones?: string | null;
  lineas?: { formatoId?: number; formato?: string; producto?: string; cantidadPaquetes?: number; precioUnitario?: number; importe?: number }[];
};
type DireccionCliente = {
  direccionId?: number;
  alias?: string;
  direccion: string;
  referencias?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  contactoRecepcion?: string | null;
  telefonoRecepcion?: string | null;
  estado?: string;
};
type RecorridoDetalle = {
  recorridoId: number;
  fecha?: string;
  puntoSalida?: string;
  distanciaEstimada?: number | null;
  estado: string;
  vehiculo?: { vehiculoId?: number; placa?: string; capacidadCarga?: number };
  repartidor?: { repartidorId?: number; nombre?: string };
  entregas?: Entrega[];
  carga?: { loteId: number; formatoId: number; cantidadCargada?: number; cantidadEntregada?: number; cantidadRetornada?: number; cantidadPerdida?: number }[];
};
type ExistenciaCarga = {
  loteId: number;
  formatoId: number;
  almacenamientoId: number;
  producto?: string;
  formato?: string;
  codigoLote?: string;
  disponible?: number;
};

const mapsUrl = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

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
    ...(permisos.includes("pedidos.gestionar") || permisos.includes("ventas.leer") ? ["Pedidos web"] : []),
    ...(permisos.includes("logistica.leer") || permisos.includes("logistica.gestionar") || permisos.includes("reparto.ejecutar") ? ["Recorridos"] : []),
    ...(permisos.includes("reparto.ejecutar") ? ["Mis entregas"] : []),
  ];
  const [tabActiva, setTabActiva] = useState(tabs[0] ?? "");
  const [pedidoParaRecorrido, setPedidoParaRecorrido] = useState<number | null>(null);

  return (
    <section className={base.surface}>
      {aviso && <p className={base.success} role="status">{aviso}</p>}
      <Pestanas opciones={tabs} activa={tabActiva} cambiar={setTabActiva}>
        {activa => {
          if (activa === "Mis entregas") return <TabMisEntregas gestionar={permisos.includes("logistica.gestionar")} avisar={setAviso} />;
          if (activa === "Pedidos web") {
            return (
              <TabPedidosWeb
                permisos={permisos}
                avisar={setAviso}
                irARecorrido={id => {
                  setPedidoParaRecorrido(id);
                  if (tabs.includes("Recorridos")) setTabActiva("Recorridos");
                }}
              />
            );
          }
          return (
            <TabRecorridos
              permisos={permisos}
              pedidoPreseleccionado={pedidoParaRecorrido}
              limpiarPreseleccion={() => setPedidoParaRecorrido(null)}
              avisar={setAviso}
            />
          );
        }}
      </Pestanas>
    </section>
  );
}

function TabRecorridos({
  permisos, pedidoPreseleccionado, limpiarPreseleccion, avisar,
}: {
  permisos: string[];
  pedidoPreseleccionado: number | null;
  limpiarPreseleccion: () => void;
  avisar: (m: string) => void;
}) {
  const api = useApiPersonal();
  const enviar = useEnviar();
  const puedeDespachar = permisos.includes("reparto.ejecutar") || permisos.includes("logistica.gestionar");
  const puedeLeerLog = permisos.includes("logistica.leer") || permisos.includes("logistica.gestionar");
  const puedeLeerVentas = permisos.includes("ventas.leer");
  const puedeLeerInv = permisos.includes("inventario.leer");
  const puedeLeerReportes = permisos.includes("reportes.leer");

  const [repartidores, setRepartidores] = useState<Repartidor[]>([]);
  const [pedidosRecientes, setPedidosRecientes] = useState<PedidoResumen[]>([]);
  const [existencias, setExistencias] = useState<ExistenciaCarga[]>([]);
  const [recorridosRecientes, setRecorridosRecientes] = useState<number[]>([]);
  const [recorridoId, setRecorridoId] = useState<number | null>(null);
  const [consultaId, setConsultaId] = useState("");
  const [recorrido, setRecorrido] = useState<RecorridoDetalle | null>(null);
  const [pedidoIdsTexto, setPedidoIdsTexto] = useState(pedidoPreseleccionado ? String(pedidoPreseleccionado) : "");
  const [loteCargaClave, setLoteCargaClave] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    if (puedeLeerLog) {
      api<Repartidor[] | { items?: Repartidor[] }>("logistica/repartidores")
        .then(res => { if (activo) setRepartidores(Array.isArray(res) ? res : res?.items ?? []); })
        .catch(() => {});
    }
    const puedeLeerPedidos = permisos.includes("pedidos.gestionar") || puedeLeerVentas;
    if (puedeLeerPedidos) {
      api<PedidoDetalle[] | { items?: PedidoDetalle[] }>("pedidos?pagina=1&tamano=40")
        .then(res => {
          if (!activo) return;
          const lista = Array.isArray(res) ? res : res?.items ?? [];
          setPedidosRecientes(lista.filter(p => typeof (p.pedidoClienteId ?? p.pedidoId) === "number").map(p => ({
            pedidoClienteId: Number(p.pedidoClienteId ?? p.pedidoId),
            clienteId: p.clienteId,
            cliente: p.cliente ?? null,
            fecha: p.fechaPedido ?? "",
            direccion: p.direccion ?? null,
            modalidad: p.modalidad ?? null,
            estadoPedido: p.estado,
            costoEnvio: p.costoEnvio,
            total: Number(p.total ?? 0),
          })));
        })
        .catch(() => {
          if (!puedeLeerVentas) return;
          api<VentaPedido[] | { items?: VentaPedido[] }>("ventas?pagina=1&tamano=40")
            .then(res => {
              if (!activo) return;
              const lista = Array.isArray(res) ? res : res?.items ?? [];
              setPedidosRecientes(lista.filter(v => typeof v.pedidoClienteId === "number" && v.pedidoClienteId > 0).map(v => ({
                pedidoClienteId: v.pedidoClienteId!,
                clienteId: v.clienteId,
                cliente: v.cliente ?? null,
                fecha: v.fecha,
                costoEnvio: v.costoEnvio,
                total: v.total,
                estadoVenta: v.estado,
                estadoPago: v.estadoPago,
              })));
            })
            .catch(() => {});
        });
    }
    if (puedeLeerInv && puedeDespachar) {
      api<ExistenciaCarga[] | { items?: ExistenciaCarga[] }>("inventario/existencias?soloDisponibles=true&pagina=1&tamano=100")
        .then(res => {
          if (!activo) return;
          const lista = Array.isArray(res) ? res : res?.items ?? [];
          setExistencias(lista);
          if (lista[0]) setLoteCargaClave(`${lista[0].loteId}:${lista[0].formatoId}`);
        })
        .catch(() => {});
    }
    if (puedeLeerLog || puedeLeerReportes) {
      const desdeRecorridos = puedeLeerLog
        ? api<RecorridoDetalle[] | { items?: RecorridoDetalle[] }>("logistica/recorridos?pagina=1&tamano=20")
            .then(res => {
              const lista = Array.isArray(res) ? res : res?.items ?? [];
              return [...new Set(lista.map(r => r.recorridoId).filter(Boolean))].sort((a, b) => b - a);
            })
        : Promise.reject(new Error("sin permiso"));
      desdeRecorridos
        .catch(() =>
          puedeLeerReportes
            ? api<{ recorridos?: { recorridoId: number }[] }>("reportes/reparto")
                .then(res => [...new Set((res?.recorridos ?? []).map(r => r.recorridoId).filter(Boolean))].sort((a, b) => b - a))
            : [],
        )
        .then(ids => { if (activo && ids.length) setRecorridosRecientes(ids.slice(0, 8)); })
        .catch(() => {});
    }
    return () => { activo = false; };
  }, [api, permisos, puedeLeerLog, puedeLeerVentas, puedeLeerInv, puedeDespachar, puedeLeerReportes]);

  async function cargar(id: number) {
    setError("");
    try {
      const r = await api<RecorridoDetalle>(`logistica/recorridos/${id}`);
      setRecorrido(r);
      setRecorridoId(id);
      setConsultaId(String(id));
    } catch (e) { setError(mensajeError(e)); }
  }

  const asignacionesActivas = repartidores
    .filter(r => r.asignacionActiva)
    .map(r => {
      const actual = r.historialOperativo?.find(h => h.asignacionId === r.asignacionActiva);
      const etiqueta = `#${r.asignacionActiva} · ${r.empleado ?? r.nombre ?? `Repartidor #${r.repartidorId}`}${actual?.placa ? ` (${actual.placa})` : ""}`;
      return [r.asignacionActiva!, etiqueta] as const;
    });

  const puntosMapa: Punto[] = (recorrido?.entregas ?? [])
    .filter(e => typeof e.pedido?.destinoLatitud === "number" && typeof e.pedido?.destinoLongitud === "number")
    .map(e => ({ lat: e.pedido!.destinoLatitud!, lng: e.pedido!.destinoLongitud! }));

  function alternarPedidoEnLista(id: number) {
    const actuales = pedidoIdsTexto.split(",").map(x => Number(x.trim())).filter(n => n > 0);
    const siguiente = actuales.includes(id) ? actuales.filter(n => n !== id) : [...actuales, id];
    setPedidoIdsTexto(siguiente.join(", "));
  }

  return (
    <>
      {error && <p className={base.error} role="alert">{error}</p>}
      {pedidoPreseleccionado && (
        <p className={base.notice} role="status">
          Pedido <strong>#{pedidoPreseleccionado}</strong> listo para asignar. Crea un recorrido (o consulta uno abierto), asigna el pedido y confirma la carga para que aparezca en la app del repartidor.
        </p>
      )}
      <div className={s.dosColumnas}>
        {puedeDespachar && (
          <Seccion titulo="1. Nuevo recorrido (para repartidor)">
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
                avisar(`Recorrido #${rid ?? ""} creado. Ahora asigna los pedidos y confirma la carga.`);
                if (rid) {
                  setRecorridosRecientes(prev => [rid, ...prev.filter(x => x !== rid)].slice(0, 8));
                  await cargar(rid);
                }
              }}
            >
              {asignacionesActivas.length > 0 ? (
                <Lista titulo="Repartidor y vehículo asignado" nombre="asignacionId" valor={asignacionesActivas[0][0]} opciones={asignacionesActivas} />
              ) : (
                <Numero titulo="Asignación ID" nombre="asignacionId" valor={1} min={1} ayuda="Crea primero una asignación en Vehículos y repartidores." />
              )}
              <Texto titulo="Fecha" nombre="fecha" type="date" valor={hoy()} required />
              <Texto titulo="Punto de salida" nombre="puntoSalida" valor="Planta Bajo Cero" required />
              <Numero titulo="Latitud salida" nombre="latitud" valor={-19.0353} decimales />
              <Numero titulo="Longitud salida" nombre="longitud" valor={-65.2592} decimales />
            </Formulario>
          </Seccion>
        )}

        <Seccion titulo="Consultar recorrido">
          <form className={base.filters} onSubmit={e => { e.preventDefault(); const n = Number(consultaId); if (n > 0) void cargar(n); }}>
            <label>ID recorrido<input type="number" min={1} value={consultaId} onChange={e => setConsultaId(e.target.value)} /></label>
            <button className={base.button}>Consultar</button>
          </form>
          {recorridosRecientes.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10, alignItems: "center" }}>
              <small>Recientes:</small>
              {recorridosRecientes.map(id => (
                <Boton key={id} tipo={recorridoId === id ? "principal" : "secundario"} onClick={() => void cargar(id)}>
                  #{id}
                </Boton>
              ))}
            </div>
          )}
          {recorrido && (
            <div style={{ marginTop: 14 }}>
              <Detalles
                datos={[
                  ["Recorrido", `#${recorrido.recorridoId}`],
                  ["Estado", estado(recorrido.estado)],
                  ["Repartidor", recorrido.repartidor?.nombre ?? "—"],
                  ["Vehículo", recorrido.vehiculo?.placa ? `${recorrido.vehiculo.placa}${recorrido.vehiculo.capacidadCarga ? ` (${numero(recorrido.vehiculo.capacidadCarga)} kg)` : ""}` : "—"],
                  ["Fecha", fecha(recorrido.fecha)],
                  ["Salida", recorrido.puntoSalida ?? "—"],
                  ["Distancia est.", typeof recorrido.distanciaEstimada === "number" ? `${numero(recorrido.distanciaEstimada)} km` : "—"],
                ]}
              />
            </div>
          )}
        </Seccion>
      </div>

      {recorrido && (
        <Seccion titulo={`Paradas y direcciones del recorrido #${recorrido.recorridoId}`}>
          {puntosMapa.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <Mapa key={puntosMapa.map(p => `${p.lat},${p.lng}`).join("|")} descripcion={`Ruta del recorrido ${recorrido.recorridoId}`} puntos={puntosMapa} ruta />
            </div>
          )}
          <Tabla
            filas={recorrido.entregas ?? []}
            clave={x => x.entregaId}
            vacio="Este recorrido aún no tiene pedidos asignados."
            columnas={[
              { titulo: "Parada", celda: x => <strong>#{x.ordenParada ?? "—"}</strong> },
              { titulo: "Pedido", celda: x => `#${x.pedidoClienteId ?? x.pedidoId ?? "—"}` },
              { titulo: "Cliente", celda: x => x.pedido?.cliente ?? "—" },
              {
                titulo: "Dirección de entrega",
                celda: x => {
                  const dir = x.direccion ?? x.pedido?.destinoDireccion ?? "—";
                  const lat = x.pedido?.destinoLatitud;
                  const lng = x.pedido?.destinoLongitud;
                  return (
                    <>
                      <span>{dir}</span>
                      {typeof lat === "number" && typeof lng === "number" && (
                        <>
                          <br />
                          <a href={mapsUrl(lat, lng)} target="_blank" rel="noreferrer">
                            Ver en Google Maps ↗
                          </a>
                        </>
                      )}
                    </>
                  );
                },
              },
              { titulo: "Estado", celda: x => estado(x.estado) },
            ]}
          />
          {recorrido.carga && recorrido.carga.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <strong>Carga registrada en el vehículo:</strong>
              <ul className={s.resumenLineas}>
                {recorrido.carga.map((c, i) => (
                  <li key={i}>
                    <span>Lote #{c.loteId} · Formato #{c.formatoId}</span>
                    <span>
                      Cargados: <b>{numero(c.cantidadCargada ?? 0)}</b> · Entregados: {numero(c.cantidadEntregada ?? 0)} · Retornados: {numero(c.cantidadRetornada ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Seccion>
      )}

      {puedeDespachar && recorridoId !== null && (
        <div className={s.dosColumnas} style={{ marginTop: 18 }}>
          <Seccion titulo={`2. Asignar pedidos al recorrido #${recorridoId}`}>
            <p style={{ marginTop: 0 }}>
              Al asignar pedidos (en estado <strong>pendiente de reparto</strong>) y confirmar la carga, la solicitud llega automáticamente a la app del repartidor con la dirección y ubicación GPS.
            </p>
            {pedidosRecientes.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                {pedidosRecientes.slice(0, 8).map(v => {
                  const pid = v.pedidoClienteId!;
                  const elegido = pedidoIdsTexto.split(",").map(x => Number(x.trim())).includes(pid);
                  return (
                    <Boton key={pid} tipo={elegido ? "principal" : "secundario"} onClick={() => alternarPedidoEnLista(pid)}>
                      #{pid} {v.cliente ?? ""}
                    </Boton>
                  );
                })}
              </div>
            )}
            <Formulario
              boton="Asignar pedidos al repartidor"
              guardar={async v => {
                const pedidoIds = pedidoIdsTexto.split(",").map(x => Number(x.trim())).filter(n => n > 0);
                if (!pedidoIds.length) throw new Error("Indica al menos un ID de pedido válido.");
                await enviar("POST", `logistica/recorridos/${recorridoId}/pedidos`, { pedidoIds, optimizarOrden: v.marcado("optimizarOrden") });
                avisar(`Pedidos (${pedidoIds.join(", ")}) asignados al recorrido #${recorridoId}. Confirma la carga para iniciar el reparto.`);
                limpiarPreseleccion();
                await cargar(recorridoId);
              }}
            >
              <label data-ancho>
                IDs de pedido (separados por comas)
                <input
                  value={pedidoIdsTexto}
                  onChange={e => setPedidoIdsTexto(e.target.value)}
                  placeholder="Ej. 11, 12"
                  required
                />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input type="checkbox" name="optimizarOrden" defaultChecked />
                Optimizar orden de paradas automáticamente
              </label>
            </Formulario>
          </Seccion>

          <Seccion titulo="3. Confirmar carga y cierre">
            <Formulario
              boton="Confirmar carga (poner en curso)"
              guardar={async v => {
                let loteId = v.numero("loteId");
                let formatoId = v.numero("formatoId");
                if (existencias.length > 0 && loteCargaClave) {
                  const [l, f] = loteCargaClave.split(":").map(Number);
                  loteId = l;
                  formatoId = f;
                }
                await enviar("POST", `logistica/recorridos/${recorridoId}/carga`, {
                  lineas: [{ loteId, formatoId, cantidad: v.numero("cantidad") }],
                });
                avisar(`Carga confirmada. El recorrido #${recorridoId} ya está en curso en la app del repartidor.`);
                await cargar(recorridoId);
              }}
            >
              {existencias.length > 0 ? (
                <label data-ancho>
                  Producto / Lote disponible
                  <select value={loteCargaClave} onChange={e => setLoteCargaClave(e.target.value)} required>
                    {existencias.map(ex => {
                      const clave = `${ex.loteId}:${ex.formatoId}`;
                      return (
                        <option key={`${clave}:${ex.almacenamientoId}`} value={clave}>
                          {ex.producto ?? `Lote #${ex.loteId}`} · {ex.formato ?? `Fmt #${ex.formatoId}`} ({ex.codigoLote ?? `#${ex.loteId}`}, disp. {numero(ex.disponible ?? 0)})
                        </option>
                      );
                    })}
                  </select>
                </label>
              ) : (
                <>
                  <Numero titulo="Lote ID" nombre="loteId" valor={1} min={1} />
                  <Numero titulo="Formato ID" nombre="formatoId" valor={1} min={1} />
                </>
              )}
              <Numero titulo="Cantidad a cargar" nombre="cantidad" valor={1} min={1} />
            </Formulario>

            <div style={{ marginTop: 18 }}>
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
                <Numero titulo="Lote ID" nombre="loteId" valor={recorrido?.carga?.[0]?.loteId ?? 1} min={1} />
                <Numero titulo="Formato ID" nombre="formatoId" valor={recorrido?.carga?.[0]?.formatoId ?? 1} min={1} />
                <Numero titulo="Entregados" nombre="entregados" valor={recorrido?.carga?.[0]?.cantidadEntregada ?? 1} />
                <Numero titulo="Retornados" nombre="retornados" valor={0} />
                <Numero titulo="Perdidos" nombre="perdidos" valor={0} />
              </Formulario>
            </div>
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
          buscar={x => `${x.entregaId} ${x.pedidoClienteId ?? ""} ${x.pedido?.cliente ?? ""} ${x.direccion ?? x.pedido?.destinoDireccion ?? ""}`}
          vacio="No tienes entregas asignadas."
          columnas={[
            { titulo: "Parada", celda: x => <><strong>#{x.ordenParada ?? x.entregaId}</strong>{x.recorridoId ? <><br /><small>Recorrido #{x.recorridoId}</small></> : null}</> },
            { titulo: "Pedido / Cliente", celda: x => <><strong>Pedido #{x.pedidoClienteId ?? x.pedidoId ?? "—"}</strong><br /><small>{x.pedido?.cliente ?? "—"}</small></> },
            {
              titulo: "Dirección y contacto",
              celda: x => {
                const dir = x.direccion ?? x.pedido?.destinoDireccion ?? "—";
                const ref = x.pedido?.referencias;
                const contacto = [x.pedido?.contactoRecepcion, x.pedido?.telefonoRecepcion].filter(Boolean).join(" · ");
                const lat = x.pedido?.destinoLatitud;
                const lng = x.pedido?.destinoLongitud;
                return (
                  <>
                    <strong>{dir}</strong>
                    {ref && <><br /><small>Ref: {ref}</small></>}
                    {contacto && <><br /><small>Recibe: {contacto}</small></>}
                    {typeof lat === "number" && typeof lng === "number" && (
                      <>
                        <br />
                        <a href={mapsUrl(lat, lng)} target="_blank" rel="noreferrer">Abrir en Google Maps ↗</a>
                      </>
                    )}
                  </>
                );
              },
            },
            {
              titulo: "Detalle / Saldo",
              celda: x => (
                <>
                  {(x.pedido?.lineas ?? []).map((l, i) => (
                    <div key={i}><small>{l.cantidadPaquetes ?? 1}× {l.producto ?? "Producto"}{l.formato ? ` (${l.formato})` : ""}</small></div>
                  ))}
                  {typeof x.pedido?.saldo === "number" && (
                    <strong>{x.pedido.saldo > 0 ? `Cobrar ${moneda(x.pedido.saldo)}` : "Pagado"}</strong>
                  )}
                </>
              ),
            },
            { titulo: "Estado", celda: x => estado(x.estado) },
            {
              titulo: "",
              celda: x => (
                <div className={base.actions}>
                  {(x.estado === "asignada" || x.estado === "pendiente") && (
                    <Boton onClick={async () => { await enviar("POST", `reparto/entregas/${x.entregaId}/estado`, { estado: "en_camino", observacion: "Ruta iniciada" }); avisar("Entrega en camino."); recargar(); }}>En camino</Boton>
                  )}
                  {x.estado === "en_camino" && (
                    <Boton onClick={async () => { await enviar("POST", `reparto/entregas/${x.entregaId}/estado`, { estado: "en_atencion", observacion: "En puerta del cliente" }); avisar("Entrega en atención."); recargar(); }}>En atención</Boton>
                  )}
                  {["asignada", "pendiente", "en_camino", "en_atencion"].includes(x.estado) && (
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

function TabPedidosWeb({
  permisos, avisar, irARecorrido,
}: {
  permisos: string[];
  avisar: (m: string) => void;
  irARecorrido: (pedidoId: number) => void;
}) {
  const api = useApiPersonal();
  const enviar = useEnviar();
  const puedeLeerVentas = permisos.includes("ventas.leer");
  const puedeLeerClientes = permisos.includes("clientes.leer");
  const puedeGestionar = permisos.includes("pedidos.gestionar");
  const puedeDespachar = permisos.includes("reparto.ejecutar") || permisos.includes("logistica.gestionar");
  const puedeListar = puedeGestionar || puedeLeerVentas;

  const [pedidosLista, setPedidosLista] = useState<PedidoResumen[]>([]);
  const [cargandoLista, setCargandoLista] = useState(puedeListar);
  const [versionLista, setVersionLista] = useState(0);
  const [pedidoId, setPedidoId] = useState("");
  const [pedido, setPedido] = useState<PedidoDetalle | null>(null);
  const [dirDetalle, setDirDetalle] = useState<DireccionCliente | null>(null);
  const [cancelarId, setCancelarId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!puedeListar) return;
    let activo = true;
    const opts = versionLista > 0 ? { cache: "reload" as const } : undefined;
    api<PedidoDetalle[] | { items?: PedidoDetalle[] }>("pedidos?pagina=1&tamano=50", opts)
      .then(res => {
        if (!activo) return;
        const lista = Array.isArray(res) ? res : res?.items ?? [];
        setPedidosLista(lista.filter(p => typeof (p.pedidoClienteId ?? p.pedidoId) === "number").map(p => ({
          pedidoClienteId: Number(p.pedidoClienteId ?? p.pedidoId),
          clienteId: p.clienteId,
          cliente: p.cliente ?? null,
          fecha: p.fechaPedido ?? "",
          direccion: p.direccion ?? null,
          modalidad: p.modalidad ?? null,
          estadoPedido: p.estado,
          costoEnvio: p.costoEnvio,
          total: Number(p.total ?? 0),
        })));
      })
      .catch(() => {
        if (!puedeLeerVentas) return;
        return api<VentaPedido[] | { items?: VentaPedido[] }>("ventas?pagina=1&tamano=40", opts)
          .then(res => {
            if (!activo) return;
            const lista = Array.isArray(res) ? res : res?.items ?? [];
            setPedidosLista(lista.filter(v => typeof v.pedidoClienteId === "number" && v.pedidoClienteId > 0).map(v => ({
              pedidoClienteId: v.pedidoClienteId!,
              clienteId: v.clienteId,
              cliente: v.cliente ?? null,
              fecha: v.fecha,
              costoEnvio: v.costoEnvio,
              total: v.total,
              estadoVenta: v.estado,
              estadoPago: v.estadoPago,
            })));
          })
          .catch(() => {});
      })
      .finally(() => { if (activo) setCargandoLista(false); });
    return () => { activo = false; };
  }, [api, puedeListar, puedeLeerVentas, versionLista]);

  async function consultar(id: number) {
    setError("");
    setDirDetalle(null);
    setPedidoId(String(id));
    try {
      const p = await api<PedidoDetalle>(`pedidos/${id}`, { cache: "reload" });
      setPedido(p);
      const tieneInline = typeof p.destinoLatitud === "number" && typeof p.destinoLongitud === "number";
      if (!tieneInline && puedeLeerClientes && p.clienteId && p.direccion) {
        api<DireccionCliente[] | { items?: DireccionCliente[] }>(`clientes/${p.clienteId}/direcciones`)
          .then(res => {
            const lista = Array.isArray(res) ? res : res?.items ?? [];
            const texto = p.direccion?.trim().toLowerCase() ?? "";
            const exacta = lista.find(d => d.direccion.trim().toLowerCase() === texto)
              ?? lista.find(d => d.estado !== "inactiva")
              ?? lista[0]
              ?? null;
            setDirDetalle(exacta);
          })
          .catch(() => {});
      }
    } catch (e) { setError(mensajeError(e)); }
  }

  async function confirmarBorrador(id: number) {
    setError("");
    setOcupado(true);
    try {
      await enviar("POST", `pedidos/${id}/confirmar`, {});
      avisar(`Pedido #${id} confirmado y stock reservado. Ahora podés prepararlo y enviarlo a reparto.`);
      setVersionLista(v => v + 1);
      await consultar(id);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setOcupado(false);
    }
  }

  async function cambiarEstado(id: number, siguiente: "en_preparacion" | "pendiente_reparto" | "listo_retiro") {
    setError("");
    setOcupado(true);
    try {
      await enviar("POST", `pedidos/${id}/estado`, { estado: siguiente });
      avisar(`Pedido #${id} actualizado a ${siguiente.replace("_", " ")}.`);
      setVersionLista(v => v + 1);
      await consultar(id);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setOcupado(false);
    }
  }

  const actualId = Number(pedido?.pedidoClienteId ?? pedido?.pedidoId ?? pedidoId);
  const latMostrar = typeof pedido?.destinoLatitud === "number" ? pedido.destinoLatitud : dirDetalle?.latitud;
  const lngMostrar = typeof pedido?.destinoLongitud === "number" ? pedido.destinoLongitud : dirDetalle?.longitud;
  const tieneCoords = typeof latMostrar === "number" && typeof lngMostrar === "number";
  const refMostrar = pedido?.referencias ?? dirDetalle?.referencias;
  const contactoMostrar = [pedido?.contactoRecepcion ?? dirDetalle?.contactoRecepcion, pedido?.telefonoRecepcion ?? dirDetalle?.telefonoRecepcion]
    .filter(Boolean)
    .join(" · ");
  const puedeCancelarActual = Boolean(
    puedeGestionar && pedido && ["borrador", "confirmado", "en_preparacion", "pendiente_reparto", "listo_retiro"].includes(pedido.estado),
  );

  return (
    <>
      <form className={base.filters} onSubmit={e => { e.preventDefault(); const n = Number(pedidoId); if (n > 0) void consultar(n); }}>
        <label>Consultar pedido por ID<input type="number" min={1} value={pedidoId} onChange={e => setPedidoId(e.target.value)} placeholder="Ej. 13" /></label>
        <button className={base.button}>Ver pedido y dirección</button>
      </form>
      <p style={{ marginTop: 6 }}><small>Si un pedido quedó en estado <strong>borrador</strong> y no sale en la tabla de ventas, búscalo por su ID aquí arriba para confirmarlo y despacharlo.</small></p>
      {error && <p className={base.error} role="alert">{error}</p>}

      {pedido && (
        <Seccion titulo={`Pedido #${actualId}`}>
          <Detalles
            datos={[
              ["Estado", estado(pedido.estado)],
              ["Modalidad", pedido.modalidad === "domicilio" ? "Entrega a domicilio" : pedido.modalidad === "retiro" ? "Retiro en local" : (pedido.modalidad ?? "—")],
              ["Dirección de entrega", pedido.direccion || (pedido.modalidad === "retiro" ? "Retiro en local" : "Sin dirección registrada")],
              ...(refMostrar ? [["Referencias", refMostrar] as const] : []),
              ...(contactoMostrar ? [["Recibe", contactoMostrar] as const] : []),
              ...(tieneCoords
                ? [["Ubicación GPS", <a key="gps" href={mapsUrl(latMostrar!, lngMostrar!)} target="_blank" rel="noreferrer">{latMostrar!.toFixed(5)}, {lngMostrar!.toFixed(5)} · Abrir en Google Maps ↗</a>] as const]
                : []),
              ["Método de pago", pedido.metodoPago ?? "—"],
              ["Envío", typeof pedido.costoEnvio === "number" ? moneda(pedido.costoEnvio) : "—"],
              ["Total", typeof pedido.total === "number" ? moneda(pedido.total) : "—"],
              ["Fecha", pedido.fechaPedido ? fechaHora(pedido.fechaPedido) : "—"],
            ]}
          />
          {tieneCoords && (
            <div style={{ marginBottom: 14 }}>
              <Mapa
                key={`${latMostrar},${lngMostrar}`}
                descripcion={`Ubicación de entrega del pedido ${actualId}`}
                puntos={[{ lat: latMostrar!, lng: lngMostrar! }]}
              />
            </div>
          )}
          {pedido.lineas && pedido.lineas.length > 0 && (
            <ul className={s.resumenLineas}>
              {pedido.lineas.map((l, i) => (
                <li key={i}>
                  <span>
                    <b>{l.producto ?? "Producto"}</b>
                    <small>{l.formato ?? ""} · {numero(l.cantidadPaquetes ?? 1)} paq.</small>
                  </span>
                  <b>{typeof l.importe === "number" ? moneda(l.importe) : "—"}</b>
                </li>
              ))}
            </ul>
          )}
          {pedido.estado === "borrador" && (
            <p className={base.notice}>
              Este pedido está en <strong>borrador</strong> (aún no reservó stock ni creó venta/entrega). Confírmalo primero para poder enviarlo al repartidor.
            </p>
          )}
          {pedido.modalidad === "domicilio" && ["confirmado", "en_preparacion"].includes(pedido.estado) && (
            <p className={base.notice}>
              Para que este pedido llegue a la app del repartidor: pásalo a <strong>en preparación</strong> → <strong>pendiente de reparto</strong> → y luego asígnalo a un <strong>recorrido</strong>.
            </p>
          )}
          <div className={base.actions}>
            {puedeGestionar && pedido.estado === "borrador" && (
              <Boton tipo="principal" disabled={ocupado} onClick={() => void confirmarBorrador(actualId)}>
                0. Confirmar pedido (reservar stock)
              </Boton>
            )}
            {puedeGestionar && pedido.estado === "confirmado" && (
              <Boton tipo="principal" disabled={ocupado} onClick={() => void cambiarEstado(actualId, "en_preparacion")}>
                1. Iniciar preparación
              </Boton>
            )}
            {puedeGestionar && pedido.estado === "en_preparacion" && pedido.modalidad === "domicilio" && (
              <Boton tipo="principal" disabled={ocupado} onClick={() => void cambiarEstado(actualId, "pendiente_reparto")}>
                2. Marcar pendiente de reparto
              </Boton>
            )}
            {puedeGestionar && pedido.estado === "en_preparacion" && pedido.modalidad === "retiro" && (
              <Boton tipo="principal" disabled={ocupado} onClick={() => void cambiarEstado(actualId, "listo_retiro")}>
                2. Marcar listo para retiro
              </Boton>
            )}
            {puedeGestionar && pedido.estado === "listo_retiro" && (
              <Boton
                tipo="principal"
                disabled={ocupado}
                onClick={async () => {
                  setOcupado(true);
                  try {
                    await enviar("POST", `pedidos/${actualId}/retiro`);
                    avisar("Retiro registrado.");
                    setVersionLista(v => v + 1);
                    await consultar(actualId);
                  } catch (e) { setError(mensajeError(e)); } finally { setOcupado(false); }
                }}
              >
                Registrar retiro en local
              </Boton>
            )}
            {pedido.estado === "pendiente_reparto" && puedeDespachar && (
              <Boton tipo="principal" onClick={() => irARecorrido(actualId)}>
                3. Enviar a repartidor (Recorrido) →
              </Boton>
            )}
            {puedeCancelarActual && (
              <Boton tipo="peligro" disabled={ocupado} onClick={() => setCancelarId(actualId)}>
                Cancelar pedido
              </Boton>
            )}
          </div>
        </Seccion>
      )}

      {cancelarId !== null && (
        <Confirmar
          titulo={`Cancelar pedido #${cancelarId}`}
          detalle="Se liberará el stock reservado y el pedido no podrá enviarse a reparto."
          boton="Confirmar cancelación"
          peligro
          motivo="Motivo de cancelación"
          cerrar={() => setCancelarId(null)}
          aceptar={async motivo => {
            await enviar("POST", `pedidos/${cancelarId}/cancelar`, { motivo });
            avisar(`Pedido #${cancelarId} cancelado.`);
            setVersionLista(v => v + 1);
            await consultar(cancelarId);
          }}
        />
      )}

      {puedeListar && (
        <Seccion titulo="Pedidos web recientes">
          {cargandoLista ? (
            <div className={base.loading} role="status">Cargando pedidos…</div>
          ) : (
            <Tabla
              filas={pedidosLista}
              clave={x => x.pedidoClienteId}
              buscar={x => `${x.pedidoClienteId} ${x.cliente ?? ""} ${x.direccion ?? ""} ${x.estadoPedido ?? x.estadoVenta ?? ""}`}
              vacio="Todavía no hay pedidos web registrados."
              columnas={[
                { titulo: "Pedido", celda: x => <strong>#{x.pedidoClienteId}</strong> },
                { titulo: "Cliente", celda: x => <>{x.cliente ?? `Cliente #${x.clienteId ?? "—"}`}{x.direccion ? <><br /><small>{x.direccion}</small></> : null}</> },
                { titulo: "Fecha", celda: x => fechaHora(x.fecha) },
                { titulo: "Total", celda: x => <>{moneda(x.total)}{typeof x.costoEnvio === "number" && x.costoEnvio > 0 ? <><br /><small>Envío {moneda(x.costoEnvio)}</small></> : null}</>, numero: true },
                { titulo: "Estado", celda: x => x.estadoPedido ? estado(x.estadoPedido) : <>{estado(x.estadoVenta ?? "pendiente")} {estado(x.estadoPago ?? "pendiente")}</> },
                { titulo: "", celda: x => <Boton onClick={() => void consultar(x.pedidoClienteId)}>Ver dirección / Despachar</Boton> },
              ]}
            />
          )}
        </Seccion>
      )}
    </>
  );
}
