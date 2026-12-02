"use client";
import { useState } from "react";
import { creditoVigente, estadoPago, resumenCliente } from "@/negocio/comercial";
import type { Cliente, Credito, Direccion } from "@/negocio/tipos";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { useNegocio } from "./contexto";
import EditarDireccion from "./direccion";
import { fecha, moneda } from "./textos";
import { activoInactivo, Area, Boton, Detalles, Formulario, Insignia, Lista, Numero, Pestanas, Tabla, Texto } from "./ui";
import { DetalleVenta } from "./ventas";
import s from "./gestion.module.css";

const tipos = [["particular", "Particular"], ["empresa", "Empresa"]] as const;

export default function Clientes() {
  const { estado, puede } = useNegocio();
  const [editar, setEditar] = useState<Cliente | "nuevo" | null>(null);
  const [abierto, setAbierto] = useState(0);
  return (
    <section className={base.surface}>
      <Tabla
        filas={estado.clientes} clave={c => c.id} placeholder="Buscar por nombre, CI, NIT, teléfono o usuario"
        buscar={c => `${c.nombre} ${c.ci} ${c.nit} ${c.telefono} ${c.usuario} ${c.correo}`}
        filtros={[
          { titulo: "Tipo", opciones: tipos, cumple: (c, x) => c.tipo === x },
          { titulo: "Estado", opciones: activoInactivo, cumple: (c, x) => c.estado === x },
          { titulo: "Cuenta", opciones: [["deuda", "Con deuda"], ["vencida", "Con pagos vencidos"]], cumple: (c, x) => {
            const r = resumenCliente(estado, c.id);
            return x === "deuda" ? r.deuda > 0 : r.vencidas.length > 0;
          } },
        ]}
        accion={puede("clientes.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nuevo")}>+ Nuevo cliente</Boton>}
        columnas={[
          { titulo: "Cliente", celda: c => <><strong>{c.nombre}</strong><small>{c.usuario}</small></> },
          { titulo: "Documento", celda: c => <>{c.tipo === "empresa" ? `NIT ${c.nit}` : `CI ${c.ci}`}<small>{c.tipo === "empresa" ? "Empresa" : "Particular"}</small></> },
          { titulo: "Contacto", celda: c => <>{c.telefono}<small>{c.correo}</small></> },
          { titulo: "Deuda", numero: true, celda: c => moneda(resumenCliente(estado, c.id).deuda) },
          { titulo: "Estado", celda: c => <Insignia estado={c.estado} /> },
          { titulo: "", celda: c => <div className={base.actions}><Boton onClick={() => setAbierto(c.id)}>Ver ficha</Boton>{puede("clientes.gestionar") && <Boton onClick={() => setEditar(c)}>Editar</Boton>}</div> },
        ]}
      />
      {editar && <EditarCliente cliente={editar === "nuevo" ? null : editar} cerrar={() => setEditar(null)} />}
      {abierto > 0 && <Ficha clienteId={abierto} cerrar={() => setAbierto(0)} />}
    </section>
  );
}

function EditarCliente({ cliente, cerrar }: { cliente: Cliente | null; cerrar: () => void }) {
  const { ejecutar, avisar } = useNegocio();
  const [tipo, setTipo] = useState<Cliente["tipo"]>(cliente?.tipo ?? "particular");
  return (
    <Dialogo titulo={cliente ? "Editar cliente" : "Nuevo cliente"} cerrar={cerrar}>
      <Formulario boton="Guardar cliente" cancelar={cerrar} guardar={async v => {
        await ejecutar("clientes.guardar", {
          id: cliente?.id ?? 0, tipo, usuario: v.texto("usuario"), nombre: v.texto("nombre"), ci: v.texto("ci"), nit: v.texto("nit"),
          telefono: v.texto("telefono"), correo: v.texto("correo"), canal: v.opcion<Cliente["canal"]>("canal"), estado: v.opcion<Cliente["estado"]>("estado"),
        });
        cerrar();
        avisar("Cliente guardado.");
      }}>
        <Lista titulo="Tipo de cliente" nombre="tipo" valor={tipo} opciones={tipos} onChange={e => setTipo(e.target.value as Cliente["tipo"])} />
        <Texto titulo={tipo === "empresa" ? "Razón social" : "Nombre completo"} nombre="nombre" valor={cliente?.nombre} required />
        <Texto titulo={tipo === "empresa" ? "CI (opcional)" : "CI"} nombre="ci" valor={cliente?.ci} required={tipo === "particular"} />
        <Texto titulo={tipo === "empresa" ? "NIT" : "NIT (opcional)"} nombre="nit" valor={cliente?.nit} required={tipo === "empresa"} inputMode="numeric" />
        <Texto titulo="Usuario de acceso" nombre="usuario" valor={cliente?.usuario} required minLength={4} ayuda="Debe ser único. La contraseña se creará desde el backend." />
        <Texto titulo="Teléfono" nombre="telefono" valor={cliente?.telefono} type="tel" required />
        <Texto titulo="Correo (opcional)" nombre="correo" valor={cliente?.correo} type="email" />
        <Lista titulo="Recibir avisos por" nombre="canal" valor={cliente?.canal ?? "whatsapp"} opciones={[["whatsapp", "WhatsApp"], ["correo", "Correo"]]} />
        <Lista titulo="Estado" nombre="estado" valor={cliente?.estado ?? "activo"} opciones={activoInactivo} ayuda="Al desactivarlo se conserva su historial." />
      </Formulario>
    </Dialogo>
  );
}

function Ficha({ clienteId, cerrar }: { clienteId: number; cerrar: () => void }) {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [direccion, setDireccion] = useState<Direccion | "nueva" | null>(null);
  const [venta, setVenta] = useState(0);
  const cliente = estado.clientes.find(c => c.id === clienteId)!;
  const resumen = resumenCliente(estado, clienteId);
  const credito = creditoVigente(cliente);
  const pestanas = ["Resumen", "Direcciones", ...(puede("clientes.historial.leer") ? ["Historial"] : []), "Crédito"];

  if (venta) return <DetalleVenta ventaId={venta} cerrar={() => setVenta(0)} />;
  if (direccion) {
    return <EditarDireccion direccion={direccion === "nueva" ? null : direccion} estado={estado} cerrar={() => setDireccion(null)}
      guardar={async datos => { await ejecutar("direcciones.guardar", { ...datos, clienteId }); avisar("Dirección guardada."); }} />;
  }
  return (
    <Dialogo titulo={cliente.nombre} cerrar={cerrar}>
      <Pestanas opciones={pestanas}>
        {activa => {
          if (activa === "Direcciones") {
            return (
              <>
                {puede("clientes.gestionar") && <Boton tipo="principal" onClick={() => setDireccion("nueva")}>+ Agregar dirección</Boton>}
                <ul className={s.resumenLineas}>
                  {cliente.direcciones.map(d => (
                    <li key={d.id}>
                      <span><b>{d.alias}</b> · {d.direccion}<small>{d.referencias} · {d.contacto}, {d.telefono}</small></span>
                      {puede("clientes.gestionar") && <span className={base.actions}>
                        <Boton onClick={() => setDireccion(d)}>Editar</Boton>
                        <Boton onClick={async () => {
                          await ejecutar("direcciones.guardar", { ...d, clienteId, estado: d.estado === "activo" ? "inactivo" : "activo" });
                          avisar("Estado de la dirección actualizado.");
                        }}>{d.estado === "activo" ? "Desactivar" : "Activar"}</Boton>
                      </span>}
                    </li>
                  ))}
                </ul>
                {!cliente.direcciones.length && <p>No tiene direcciones guardadas.</p>}
              </>
            );
          }
          if (activa === "Historial") {
            return (
              <ul className={s.resumenLineas}>
                {[...resumen.ventas].reverse().map(v => (
                  <li key={v.id}>
                    <span><b>{v.pedidoId ? `Pedido #${v.pedidoId}` : `Venta #${v.id}`}</b><small>{fecha(v.fecha)} · {v.lineas.map(l => `${l.cantidad} × ${l.nombre}`).join(", ")}</small></span>
                    <span><Insignia estado={estadoPago(estado, v)} /> <b>{moneda(v.total)}</b> {puede("ventas.leer") && <Boton onClick={() => setVenta(v.id)}>Ver</Boton>}</span>
                  </li>
                ))}
                {!resumen.ventas.length && <li>Todavía no tiene compras ni pedidos.</li>}
              </ul>
            );
          }
          if (activa === "Crédito") return <CreditoCliente cliente={cliente} />;
          return (
            <Detalles datos={[
              ["Tipo", cliente.tipo === "empresa" ? "Empresa" : "Particular"], ["Documento", cliente.tipo === "empresa" ? `NIT ${cliente.nit}` : `CI ${cliente.ci}`],
              ["Teléfono", cliente.telefono], ["Correo", cliente.correo],
              ["Deuda de ventas entregadas", moneda(resumen.deuda)], ["Por cobrar, sin entregar", moneda(resumen.porEntregar)],
              ["Crédito", credito ? `Hasta ${moneda(credito.limite)}` : "Sin crédito vigente"], ["Ventas con pago vencido", resumen.vencidas.length],
            ]} />
          );
        }}
      </Pestanas>
    </Dialogo>
  );
}

function CreditoCliente({ cliente }: { cliente: Cliente }) {
  const { ejecutar, avisar, puede } = useNegocio();
  const [estado, setEstado] = useState<Credito["estado"]>(creditoVigente(cliente) ? "habilitado" : "suspendido");
  const ultimo = cliente.creditos.at(-1);
  return (
    <>
      {puede("creditos.autorizar") && (
        <Formulario key={cliente.creditos.length} boton={estado === "habilitado" ? "Autorizar crédito" : "Suspender crédito"} peligro={estado === "suspendido"} guardar={async v => {
          await ejecutar("creditos.autorizar", {
            clienteId: cliente.id, estado, limite: estado === "habilitado" ? v.numero("limite") : 0,
            plazoDias: estado === "habilitado" ? v.numero("plazo") : 0, condiciones: v.texto("condiciones"),
          });
          avisar("Crédito actualizado.");
        }}>
          <Lista titulo="Crédito" nombre="estado" valor={estado} opciones={[["habilitado", "Habilitado"], ["suspendido", "Suspendido"]]} onChange={e => setEstado(e.target.value as Credito["estado"])} />
          {estado === "habilitado" && <><Numero titulo="Límite (Bs)" nombre="limite" valor={ultimo?.limite || ""} decimales /><Numero titulo="Plazo (días)" nombre="plazo" valor={ultimo?.plazoDias || 30} min={1} /></>}
          <Area titulo={estado === "habilitado" ? "Condiciones" : "Motivo"} nombre="condiciones" required />
        </Formulario>
      )}
      <h3>Historial de autorizaciones</h3>
      <ul className={s.resumenLineas}>
        {[...cliente.creditos].reverse().map((c, i) => <li key={i}><span>{c.condiciones}<small>{fecha(c.fecha)} · {c.responsable}{c.limite > 0 && ` · ${moneda(c.limite)} en ${c.plazoDias} días`}</small></span><Insignia estado={c.estado} /></li>)}
        {!cliente.creditos.length && <li>No hay autorizaciones registradas.</li>}
      </ul>
    </>
  );
}
