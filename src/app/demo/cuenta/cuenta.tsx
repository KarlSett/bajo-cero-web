"use client";
import Link from "next/link";
import { useState } from "react";
import { creditoVigente, pendientePrestamo, resumenCliente } from "@/negocio/comercial";
import type { Cliente, Direccion, Estado } from "@/negocio/tipos";
import { useNegocio } from "../../panel/gestion/contexto";
import EditarDireccion from "../../panel/gestion/direccion";
import { fecha, fechaHora, moneda } from "../../panel/gestion/textos";
import { Boton, Confirmar, Formulario, Insignia, Lista, Texto } from "../../panel/gestion/ui";
import ZonaCliente from "../zona-cliente";
import s from "../cliente.module.css";

export default function Cuenta() {
  return (
    <ZonaCliente titulo="Mi cuenta" detalle="Tus datos, direcciones y avisos en un solo lugar.">
      {(cliente, estado) => <Contenido key={cliente.id} cliente={cliente} estado={estado} />}
    </ZonaCliente>
  );
}

function Contenido({ cliente, estado }: { cliente: Cliente; estado: Estado }) {
  const { ejecutar, avisar } = useNegocio();
  const [direccion, setDireccion] = useState<Direccion | "nueva" | null>(null);
  const [quitar, setQuitar] = useState<Direccion | null>(null);
  const credito = creditoVigente(cliente);
  const { deuda, porEntregar } = resumenCliente(estado, cliente.id);
  const prestamos = estado.prestamos.filter(p => p.clienteId === cliente.id && pendientePrestamo(p) > 0);
  const avisos = estado.notificaciones.filter(n => n.clienteId === cliente.id).reverse().slice(0, 8);
  return (
    <>
      <div className={s.cifras}>
        <div><span>Por pagar de compras entregadas</span><strong>{moneda(deuda)}</strong></div>
        <div><span>Por pagar al recibir</span><strong>{moneda(porEntregar)}</strong></div>
        {credito && <div><span>Límite de crédito · {credito.plazoDias} días</span><strong>{moneda(credito.limite)}</strong></div>}
      </div>
      <div className={s.columnas}>
        <section className={s.bloque}>
          <h2>Mis datos</h2>
          <p><strong>{cliente.tipo === "empresa" ? "NIT" : "CI"}:</strong> {cliente.nit || cliente.ci}<small>Si necesitas corregir tu documento, comunícate con el equipo.</small></p>
          <Formulario boton="Guardar cambios" guardar={async v => {
            await ejecutar("clientes.actualizarPropio", {
              ...cliente, nombre: v.texto("nombre"), telefono: v.texto("telefono"), correo: v.texto("correo"), canal: v.opcion<Cliente["canal"]>("canal"),
            });
            avisar("Tus datos se actualizaron.");
          }}>
            <Texto titulo={cliente.tipo === "empresa" ? "Razón social" : "Nombre completo"} nombre="nombre" valor={cliente.nombre} required ancho />
            <Texto titulo="Teléfono" nombre="telefono" valor={cliente.telefono} type="tel" required />
            <Texto titulo="Correo" nombre="correo" valor={cliente.correo} type="email" />
            <Lista titulo="Recibir avisos por" nombre="canal" valor={cliente.canal} opciones={[["whatsapp", "WhatsApp"], ["correo", "Correo"]]} />
          </Formulario>
        </section>
        <div className={s.lateral}>
          <section className={s.bloque}>
            <div className={s.titular}><h2>Mis direcciones</h2><Boton onClick={() => setDireccion("nueva")}>+ Agregar</Boton></div>
            <ul className={s.lista}>
              {cliente.direcciones.filter(d => d.estado === "activo").map(d => (
                <li key={d.id}>
                  <span><strong>{d.alias}</strong><small>{d.direccion}</small></span>
                  <span className={s.estados}><Boton onClick={() => setDireccion(d)}>Editar</Boton><Boton onClick={() => setQuitar(d)}>Quitar</Boton></span>
                </li>
              ))}
            </ul>
          </section>
          {prestamos.length > 0 && (
            <section className={s.bloque}>
              <h2>Envases y equipos prestados</h2>
              <ul className={s.lista}>{prestamos.map(p => <li key={p.id}><span><strong>{pendientePrestamo(p)} × {estado.tiposActivo.find(t => t.id === p.tipoActivoId)?.nombre}</strong><small>{p.plazo ? `Devolver hasta el ${fecha(p.plazo)}` : "Sin fecha límite"}</small></span></li>)}</ul>
            </section>
          )}
          <section className={s.bloque}>
            <h2>Avisos recientes</h2>
            <ul className={s.lista}>
              {avisos.map(n => <li key={n.id}><span><Link href={`/demo/pedidos/${n.pedidoId}`}>Pedido #{n.pedidoId}</Link>: {n.texto}<small>{fechaHora(n.fecha)} · {n.canal === "correo" ? "Correo" : "WhatsApp"}</small></span><Insignia estado={n.resultado} /></li>)}
              {!avisos.length && <li>Aquí aparecerán los cambios de tus pedidos.</li>}
            </ul>
          </section>
        </div>
      </div>
      {direccion && (
        <EditarDireccion direccion={direccion === "nueva" ? null : direccion} estado={estado} cerrar={() => setDireccion(null)}
          guardar={async datos => { await ejecutar("direcciones.guardarPropia", { ...datos, clienteId: cliente.id }); avisar("Dirección guardada."); }} />
      )}
      {quitar && (
        <Confirmar titulo="Quitar dirección" boton="Quitar" peligro cerrar={() => setQuitar(null)}
          detalle="Ya no aparecerá en tus próximos pedidos. Los anteriores conservarán sus datos."
          aceptar={async () => { await ejecutar("direcciones.guardarPropia", { ...quitar, clienteId: cliente.id, estado: "inactivo" }); avisar("Dirección quitada."); }} />
      )}
    </>
  );
}
