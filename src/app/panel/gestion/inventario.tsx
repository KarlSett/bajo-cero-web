"use client";
import { useState } from "react";
import { libre, nombreUbicacion, vencido } from "@/negocio/inventario";
import type { Deposito, EstadoRegistro, Existencia } from "@/negocio/tipos";
import { hoy } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { useNegocio } from "./contexto";
import { Foto } from "./imagen";
import { fecha, fechaHora, numero } from "./textos";
import { activoInactivo, Area, Boton, Formulario, Insignia, Lista, Numero, Pestanas, Tabla, Texto, type Opcion } from "./ui";
import s from "./gestion.module.css";

export default function Inventario() {
  return (
    <section className={base.surface}>
      <Pestanas opciones={["Existencias", "Movimientos", "Ajustes", "Depósitos"]}>
        {activa => ({ Existencias: <Existencias />, Movimientos: <Movimientos />, Ajustes: <Ajustes />, Depósitos: <Depositos /> })[activa]}
      </Pestanas>
    </section>
  );
}

type Accion = { tipo: "ajustar" | "trasladar"; existencia: Existencia } | { tipo: "ingresar" } | null;

function Existencias() {
  const { estado, puede } = useNegocio();
  const [accion, setAccion] = useState<Accion>(null);
  const loteDe = (e: Existencia) => estado.lotes.find(l => l.id === e.loteId)!;
  const productoDe = (e: Existencia) => estado.productos.find(p => p.id === loteDe(e).productoId)!;
  const gestiona = puede("inventario.ajustar");
  return (
    <>
      <Tabla
        filas={estado.existencias.filter(e => e.fisica > 0 || e.ubicacion.startsWith("D"))} clave={e => `${e.loteId}-${e.ubicacion}`}
        placeholder="Buscar producto o lote" buscar={e => `${productoDe(e).nombre} ${productoDe(e).presentacion} ${loteDe(e).codigo}`}
        filtros={[
          { titulo: "Ubicación", opciones: [...new Set(estado.existencias.map(e => e.ubicacion))].map(u => [u, nombreUbicacion(estado, u)] as Opcion), cumple: (e, x) => e.ubicacion === x },
          { titulo: "Lote", opciones: [["vigente", "Vigente"], ["vencido", "Vencido"]], cumple: (e, x) => vencido(loteDe(e)) === (x === "vencido") },
        ]}
        accion={gestiona && <Boton tipo="principal" onClick={() => setAccion({ tipo: "ingresar" })}>+ Registrar ingreso</Boton>}
        columnas={[
          { titulo: "Producto", celda: e => <div className={s.conFoto}><Foto src={productoDe(e).imagen} /><span><strong>{productoDe(e).nombre}</strong><small>{productoDe(e).presentacion}</small></span></div> },
          { titulo: "Lote", celda: e => <>{loteDe(e).codigo}<small>{loteDe(e).vencimiento ? `Vence ${fecha(loteDe(e).vencimiento)}` : "No vence"}</small>{vencido(loteDe(e)) && <Insignia estado="vencido" />}</> },
          { titulo: "Ubicación", celda: e => nombreUbicacion(estado, e.ubicacion) },
          { titulo: "Física", numero: true, celda: e => e.fisica },
          { titulo: "Reservada", numero: true, celda: e => e.reservada },
          { titulo: "Disponible", numero: true, celda: e => <strong>{vencido(loteDe(e)) || !e.ubicacion.startsWith("D") ? 0 : libre(e)}</strong> },
          { titulo: "No apta", numero: true, celda: e => (vencido(loteDe(e)) ? e.fisica - e.reservada : e.noApta) },
          { titulo: "", celda: e => gestiona && e.ubicacion.startsWith("D") && (
            <div className={base.actions}>
              <Boton onClick={() => setAccion({ tipo: "ajustar", existencia: e })}>Ajustar</Boton>
              <Boton disabled={libre(e) <= 0} onClick={() => setAccion({ tipo: "trasladar", existencia: e })}>Trasladar</Boton>
            </div>
          ) },
        ]}
      />
      {accion?.tipo === "ingresar" && <Ingreso cerrar={() => setAccion(null)} />}
      {accion && accion.tipo !== "ingresar" && (
        <Mover tipo={accion.tipo} existencia={accion.existencia} nombre={`${productoDe(accion.existencia).nombre} · ${loteDe(accion.existencia).codigo}`} cerrar={() => setAccion(null)} />
      )}
    </>
  );
}

function Ingreso({ cerrar }: { cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  const [productoId, setProductoId] = useState("");
  const vence = estado.productos.find(p => p.id === productoId)?.vence;
  return (
    <Dialogo titulo="Registrar ingreso" cerrar={cerrar}>
      <Formulario boton="Registrar ingreso" cancelar={cerrar} guardar={async v => {
        await ejecutar("inventario.ingresar", {
          productoId, depositoId: v.numero("deposito"), cantidad: v.numero("cantidad"), costo: v.numero("costo"),
          elaboracion: v.texto("elaboracion"), vencimiento: v.texto("vencimiento"), motivo: v.texto("motivo"),
        });
        cerrar();
        avisar("Ingreso registrado en un lote nuevo.");
      }}>
        <p className={s.consecuencia}>Úsalo para el stock inicial o productos comprados para revender. Lo que se fabrica ingresa desde Producción.</p>
        <Lista titulo="Producto" nombre="producto" vacia="Elegir" opciones={estado.productos.map(p => [p.id, `${p.nombre} · ${p.presentacion}`])} onChange={e => setProductoId(e.target.value)} />
        <Lista titulo="Depósito" nombre="deposito" opciones={estado.depositos.filter(d => d.estado === "activo").map(d => [d.id, d.nombre])} />
        <Numero titulo="Cantidad" nombre="cantidad" min={1} />
        <Numero titulo="Costo por unidad (Bs)" nombre="costo" decimales />
        <Texto titulo="Fecha de elaboración o compra" nombre="elaboracion" type="date" valor={hoy()} max={hoy()} required />
        {vence && <Texto titulo="Fecha de vencimiento" nombre="vencimiento" type="date" min={hoy()} required />}
        <Area titulo="Motivo" nombre="motivo" required />
      </Formulario>
    </Dialogo>
  );
}

function Mover({ tipo, existencia: e, nombre, cerrar }: { tipo: "ajustar" | "trasladar"; existencia: Existencia; nombre: string; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  const ajustar = tipo === "ajustar";
  const destinos = estado.depositos.filter(d => d.estado === "activo" && `D${d.id}` !== e.ubicacion);
  return (
    <Dialogo titulo={ajustar ? "Ajustar existencias" : "Trasladar producto"} cerrar={cerrar}>
      <Formulario boton={ajustar ? "Confirmar ajuste" : "Confirmar traslado"} cancelar={cerrar} guardar={async v => {
        const comun = { loteId: e.loteId, ubicacion: e.ubicacion, motivo: v.texto("motivo") };
        if (ajustar) await ejecutar("inventario.ajustar", { ...comun, fisica: v.numero("fisica"), noApta: v.numero("noApta") });
        else await ejecutar("inventario.trasladar", { ...comun, depositoId: v.numero("deposito"), cantidad: v.numero("cantidad") });
        cerrar();
        avisar(ajustar ? "Ajuste registrado." : "Traslado registrado.");
      }}>
        <div className={s.consecuencia}>
          <b>{nombre}</b><br />{nombreUbicacion(estado, e.ubicacion)}: {e.fisica} físicas, {e.reservada} reservadas y {libre(e)} libres.
          {ajustar && <><br />La cantidad nueva reemplazará a la actual. El cambio quedará en el historial con tu nombre y el motivo.</>}
        </div>
        {ajustar ? (
          <>
            <Numero titulo="Cantidad física contada" nombre="fisica" valor={e.fisica} min={e.reservada} />
            <Numero titulo="De esas, no aptas para vender" nombre="noApta" valor={e.noApta} />
          </>
        ) : (
          <>
            <Lista titulo="Depósito de destino" nombre="deposito" opciones={destinos.map(d => [d.id, d.nombre])} />
            <Numero titulo="Cantidad" nombre="cantidad" min={1} max={libre(e)} />
          </>
        )}
        <Area titulo="Motivo" nombre="motivo" required />
      </Formulario>
    </Dialogo>
  );
}

function Movimientos() {
  const { estado } = useNegocio();
  const nombre = (tipo: string, id: string) => (tipo === "producto" ? estado.productos.find(p => p.id === id)?.nombre : estado.insumos.find(i => String(i.id) === id)?.nombre) ?? id;
  return (
    <Tabla
      filas={[...estado.movimientos].reverse()} clave={m => m.id} placeholder="Buscar artículo, operación, responsable o fecha"
      buscar={m => `${nombre(m.articulo, m.articuloId)} ${m.operacion} ${m.responsable} ${m.motivo} ${fecha(m.fecha)}`}
      filtros={[
        { titulo: "Tipo", opciones: [...new Set(estado.movimientos.map(m => m.tipo))].map(t => [t, t] as Opcion), cumple: (m, x) => m.tipo === x },
        { titulo: "Artículo", opciones: [["producto", "Productos"], ["insumo", "Insumos"]], cumple: (m, x) => m.articulo === x },
      ]}
      vacio="Aquí verás cada entrada, salida, traslado y ajuste."
      columnas={[
        { titulo: "Fecha", celda: m => fechaHora(m.fecha) },
        { titulo: "Movimiento", celda: m => <><strong>{m.tipo}</strong><small>{m.operacion}</small></> },
        { titulo: "Artículo", celda: m => <>{nombre(m.articulo, m.articuloId)}<small>{estado.lotes.find(l => l.id === m.loteId)?.codigo}</small></> },
        { titulo: "Cantidad", numero: true, celda: m => numero(m.cantidad) },
        { titulo: "Origen → destino", celda: m => `${nombreUbicacion(estado, m.origen) || "—"} → ${nombreUbicacion(estado, m.destino) || "—"}` },
        { titulo: "Motivo", celda: m => <>{m.motivo}<small>{m.responsable}</small></> },
      ]}
    />
  );
}

function Ajustes() {
  const { estado } = useNegocio();
  return (
    <Tabla
      filas={[...estado.ajustes].reverse()} clave={a => a.id} placeholder="Buscar artículo, motivo o responsable"
      buscar={a => `${a.articulo} ${a.motivo} ${a.responsable}`} vacio="Todavía no se hizo ningún ajuste."
      columnas={[
        { titulo: "Fecha", celda: a => fechaHora(a.fecha) },
        { titulo: "Artículo", celda: a => <><strong>{a.articulo}</strong><small>{nombreUbicacion(estado, a.ubicacion)}</small></> },
        { titulo: "Antes", numero: true, celda: a => numero(a.anterior) },
        { titulo: "Después", numero: true, celda: a => numero(a.resultante) },
        { titulo: "Motivo", celda: a => a.motivo },
        { titulo: "Responsable", celda: a => a.responsable },
      ]}
    />
  );
}

function Depositos() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [editar, setEditar] = useState<Deposito | "nuevo" | null>(null);
  const deposito = editar === "nuevo" ? null : editar;
  return (
    <>
      <Tabla
        filas={estado.depositos} clave={d => d.id} placeholder="Buscar depósito" buscar={d => `${d.nombre} ${d.direccion} ${d.tipo}`}
        accion={puede("depositos.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nuevo")}>+ Nuevo depósito</Boton>}
        columnas={[
          { titulo: "Depósito", celda: d => <><strong>{d.nombre}</strong><small>{d.direccion}</small></> },
          { titulo: "Tipo", celda: d => d.tipo },
          { titulo: "Capacidad", numero: true, celda: d => numero(d.capacidad) },
          { titulo: "Estado", celda: d => <Insignia estado={d.estado} /> },
          { titulo: "", celda: d => puede("depositos.gestionar") && <Boton onClick={() => setEditar(d)}>Editar</Boton> },
        ]}
      />
      {editar && (
        <Dialogo titulo={deposito ? "Editar depósito" : "Nuevo depósito"} cerrar={() => setEditar(null)}>
          <Formulario boton="Guardar depósito" cancelar={() => setEditar(null)} guardar={async v => {
            await ejecutar("depositos.guardar", {
              id: deposito?.id ?? 0, nombre: v.texto("nombre"), direccion: v.texto("direccion"), tipo: v.texto("tipo"),
              capacidad: v.numero("capacidad"), estado: v.opcion<EstadoRegistro>("estado"),
            });
            setEditar(null);
            avisar("Depósito guardado.");
          }}>
            <Texto titulo="Nombre" nombre="nombre" valor={deposito?.nombre} required />
            <Texto titulo="Dirección" nombre="direccion" valor={deposito?.direccion} required />
            <Lista titulo="Tipo" nombre="tipo" valor={deposito?.tipo} opciones={["Planta", "Depósito", "Frío", "Tienda"].map(t => [t, t] as const)} />
            <Numero titulo="Capacidad (unidades)" nombre="capacidad" valor={deposito?.capacidad} min={1} />
            <Lista titulo="Estado" nombre="estado" valor={deposito?.estado ?? "activo"} opciones={activoInactivo} ayuda="Para desactivarlo, primero debe estar vacío." />
          </Formulario>
        </Dialogo>
      )}
    </>
  );
}
