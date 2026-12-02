"use client";
import { useState } from "react";
import { existenciaInsumo } from "@/negocio/inventario";
import type { Compra, EstadoRegistro, Insumo, Proveedor } from "@/negocio/tipos";
import { hoy, precisar, sumar } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { useNegocio } from "./contexto";
import { fecha, fechaHora, moneda, numero } from "./textos";
import { activoInactivo, Area, Boton, Confirmar, Detalles, EditorLineas, Formulario, Insignia, Lista, Numero, Seccion, Tabla, Texto, type LineaEditable, type Opcion } from "./ui";
import s from "./gestion.module.css";

export function Insumos() {
  const { estado, puede } = useNegocio();
  const [editar, setEditar] = useState<Insumo | "nuevo" | null>(null);
  const [ajustar, setAjustar] = useState<Insumo | null>(null);
  return (
    <section className={base.surface}>
      <Tabla
        filas={estado.insumos} clave={i => i.id} placeholder="Buscar insumo" buscar={i => `${i.nombre} ${i.descripcion}`}
        filtros={[
          { titulo: "Estado", opciones: activoInactivo, cumple: (i, x) => i.estado === x },
          { titulo: "Stock", opciones: [["bajo", "En el mínimo o menos"]], cumple: i => existenciaInsumo(estado, i.id) <= i.minimo },
        ]}
        accion={puede("insumos.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nuevo")}>+ Nuevo insumo</Boton>}
        columnas={[
          { titulo: "Insumo", celda: i => <><strong>{i.nombre}</strong><small>{i.descripcion}</small></> },
          { titulo: "Existencia", numero: true, celda: i => {
            const stock = existenciaInsumo(estado, i.id);
            return <><strong>{numero(stock)} {i.unidad}</strong><small data-bajo={stock <= i.minimo || undefined}>Mínimo: {numero(i.minimo)}</small></>;
          } },
          { titulo: "Costo promedio", numero: true, celda: i => `Bs ${numero(i.costoPromedio)}` },
          { titulo: "Ubicación principal", celda: i => estado.depositos.find(d => d.id === i.depositoId)?.nombre },
          { titulo: "Estado", celda: i => <Insignia estado={i.estado} /> },
          { titulo: "", celda: i => <div className={base.actions}>
            {puede("insumos.gestionar") && <Boton onClick={() => setEditar(i)}>Editar</Boton>}
            {puede("inventario.ajustar") && <Boton onClick={() => setAjustar(i)}>Ajustar stock</Boton>}
          </div> },
        ]}
      />
      {editar && <EditarInsumo insumo={editar === "nuevo" ? null : editar} cerrar={() => setEditar(null)} />}
      {ajustar && <AjustarInsumo insumo={ajustar} cerrar={() => setAjustar(null)} />}
    </section>
  );
}

function EditarInsumo({ insumo: i, cerrar }: { insumo: Insumo | null; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  return (
    <Dialogo titulo={i ? "Editar insumo" : "Nuevo insumo"} cerrar={cerrar}>
      <Formulario boton="Guardar insumo" cancelar={cerrar} guardar={async v => {
        await ejecutar("insumos.guardar", {
          id: i?.id ?? 0, nombre: v.texto("nombre"), descripcion: v.texto("descripcion"), unidad: v.texto("unidad"),
          minimo: v.numero("minimo"), depositoId: v.numero("deposito"), estado: v.opcion<EstadoRegistro>("estado"),
        });
        cerrar();
        avisar("Insumo guardado.");
      }}>
        <p className={s.consecuencia}>La existencia y el costo no se editan aquí. Cambian con compras, producción y ajustes.</p>
        <Texto titulo="Nombre" nombre="nombre" valor={i?.nombre} required />
        <Texto titulo="Unidad de medida" nombre="unidad" valor={i?.unidad} placeholder="unidades, kg, litros…" required />
        <Numero titulo="Existencia mínima" nombre="minimo" valor={i?.minimo} decimales />
        <Lista titulo="Ubicación principal" nombre="deposito" valor={i?.depositoId} opciones={estado.depositos.filter(d => d.estado === "activo").map(d => [d.id, d.nombre])} />
        <Lista titulo="Estado" nombre="estado" valor={i?.estado ?? "activo"} opciones={activoInactivo} />
        <Area titulo="Descripción" nombre="descripcion" valor={i?.descripcion} />
      </Formulario>
    </Dialogo>
  );
}

function AjustarInsumo({ insumo, cerrar }: { insumo: Insumo; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  const [depositoId, setDepositoId] = useState(insumo.depositoId);
  const actual = estado.existenciasInsumo.find(e => e.insumoId === insumo.id && e.depositoId === depositoId)?.cantidad ?? 0;
  return (
    <Dialogo titulo={`Ajustar ${insumo.nombre}`} cerrar={cerrar}>
      <Formulario boton="Confirmar ajuste" cancelar={cerrar} guardar={async v => {
        await ejecutar("insumos.ajustar", { insumoId: insumo.id, depositoId, cantidad: v.numero("cantidad"), motivo: v.texto("motivo") });
        cerrar();
        avisar("Ajuste registrado.");
      }}>
        <p className={s.consecuencia}>Ahora hay {numero(actual)} {insumo.unidad}. La cantidad nueva reemplazará a la actual y quedará en el historial.</p>
        <Lista titulo="Depósito" nombre="deposito" valor={depositoId} opciones={estado.depositos.filter(d => d.estado === "activo").map(d => [d.id, d.nombre])} onChange={e => setDepositoId(Number(e.target.value))} />
        <Numero key={depositoId} titulo={`Cantidad contada (${insumo.unidad})`} nombre="cantidad" valor={actual} decimales />
        <Area titulo="Motivo" nombre="motivo" required />
      </Formulario>
    </Dialogo>
  );
}

export function Proveedores() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [editar, setEditar] = useState<Proveedor | "nuevo" | null>(null);
  const p = editar === "nuevo" ? null : editar;
  return (
    <section className={base.surface}>
      <Tabla
        filas={estado.proveedores} clave={x => x.id} placeholder="Buscar por nombre, NIT, teléfono o contacto"
        buscar={x => `${x.razonSocial} ${x.nit} ${x.contacto} ${x.telefonos.join(" ")} ${x.descripcion}`}
        filtros={[{ titulo: "Estado", opciones: activoInactivo, cumple: (x, valor) => x.estado === valor }]}
        accion={puede("proveedores.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nuevo")}>+ Nuevo proveedor</Boton>}
        columnas={[
          { titulo: "Proveedor", celda: x => <><strong>{x.razonSocial}</strong><small>NIT {x.nit}</small></> },
          { titulo: "Contacto", celda: x => <>{x.contacto}<small>{x.telefonos.join(" · ")}</small></> },
          { titulo: "Qué ofrece", celda: x => x.descripcion || "—" },
          { titulo: "Compras", numero: true, celda: x => estado.compras.filter(c => c.proveedorId === x.id).length },
          { titulo: "Estado", celda: x => <Insignia estado={x.estado} /> },
          { titulo: "", celda: x => puede("proveedores.gestionar") && <Boton onClick={() => setEditar(x)}>Editar</Boton> },
        ]}
      />
      {editar && (
        <Dialogo titulo={p ? "Editar proveedor" : "Nuevo proveedor"} cerrar={() => setEditar(null)}>
          <Formulario boton="Guardar proveedor" cancelar={() => setEditar(null)} guardar={async v => {
            await ejecutar("proveedores.guardar", {
              id: p?.id ?? 0, razonSocial: v.texto("razon"), nit: v.texto("nit"), direccion: v.texto("direccion"), contacto: v.texto("contacto"),
              telefonos: v.texto("telefonos").split(",").map(t => t.trim()).filter(Boolean), correo: v.texto("correo"),
              descripcion: v.texto("descripcion"), estado: v.opcion<EstadoRegistro>("estado"),
            });
            setEditar(null);
            avisar("Proveedor guardado.");
          }}>
            <Texto titulo="Razón social" nombre="razon" valor={p?.razonSocial} required />
            <Texto titulo="NIT" nombre="nit" valor={p?.nit} inputMode="numeric" required />
            <Texto titulo="Persona de contacto" nombre="contacto" valor={p?.contacto} required />
            <Texto titulo="Teléfonos" nombre="telefonos" valor={p?.telefonos.join(", ")} ayuda="Separa varios con comas." required />
            <Texto titulo="Correo (opcional)" nombre="correo" valor={p?.correo} type="email" />
            <Texto titulo="Dirección (opcional)" nombre="direccion" valor={p?.direccion} />
            <Lista titulo="Estado" nombre="estado" valor={p?.estado ?? "activo"} opciones={activoInactivo} ayuda="Sus compras anteriores se conservan." />
            <Area titulo="Qué ofrece" nombre="descripcion" valor={p?.descripcion} />
          </Formulario>
        </Dialogo>
      )}
    </section>
  );
}

export function Compras() {
  const { estado, puede } = useNegocio();
  const [editar, setEditar] = useState<Compra | "nueva" | null>(null);
  const [abierta, setAbierta] = useState(0);
  const proveedor = (c: Compra) => estado.proveedores.find(p => p.id === c.proveedorId)?.razonSocial ?? "—";
  return (
    <section className={base.surface}>
      <Tabla
        filas={[...estado.compras].reverse()} clave={c => c.id} placeholder="Buscar por número, proveedor o fecha"
        buscar={c => `${c.id} ${proveedor(c)} ${fecha(c.fecha)} ${fecha(c.llegada)}`}
        filtros={[
          { titulo: "Estado", opciones: [["pedida", "Pedida"], ["parcial", "Parcial"], ["recibida", "Recibida"], ["cancelada", "Cancelada"]], cumple: (c, x) => c.estado === x },
          { titulo: "Llegada", opciones: [["atrasada", "Atrasada"]], cumple: c => !!c.llegada && c.llegada < hoy() && (c.estado === "pedida" || c.estado === "parcial") },
        ]}
        accion={puede("compras.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nueva")}>+ Nueva compra</Boton>}
        columnas={[
          { titulo: "Compra", celda: c => <><strong>#{c.id}</strong><small>{fecha(c.fecha)}</small></> },
          { titulo: "Proveedor", celda: proveedor },
          { titulo: "Llegada prevista", celda: c => fecha(c.llegada) },
          { titulo: "Total", numero: true, celda: c => moneda(sumar(c.lineas, l => l.cantidad * l.costo)) },
          { titulo: "Estado", celda: c => <Insignia estado={c.estado} /> },
          { titulo: "", celda: c => <Boton onClick={() => setAbierta(c.id)}>Ver compra</Boton> },
        ]}
      />
      {editar && <EditarCompra compra={editar === "nueva" ? null : editar} cerrar={() => setEditar(null)} />}
      {abierta > 0 && !editar && <DetalleCompra compraId={abierta} editar={setEditar} cerrar={() => setAbierta(0)} />}
    </section>
  );
}

function EditarCompra({ compra, cerrar }: { compra: Compra | null; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  const [lineas, setLineas] = useState<LineaEditable[]>(
    compra?.lineas.map(l => ({ id: String(l.insumoId), cantidad: String(l.cantidad), costo: String(l.costo) })) ?? [{ id: "", cantidad: "", costo: "" }],
  );
  const insumos = estado.insumos.filter(i => i.estado === "activo").map(i => [i.id, `${i.nombre} (${i.unidad})`] as Opcion);
  const total = sumar(lineas, l => Number(l.cantidad) * Number(l.costo) || 0);
  return (
    <Dialogo titulo={compra ? `Editar compra #${compra.id}` : "Nueva compra"} cerrar={cerrar}>
      <Formulario boton="Guardar compra" cancelar={cerrar} guardar={async v => {
        await ejecutar("compras.guardar", {
          id: compra?.id ?? 0, proveedorId: v.numero("proveedor"), fecha: v.texto("fecha"), llegada: v.texto("llegada"), observaciones: v.texto("observaciones"),
          lineas: lineas.map(l => ({ insumoId: Number(l.id), cantidad: Number(l.cantidad), costo: Number(l.costo) })),
        });
        cerrar();
        avisar("Compra guardada. El stock cambiará cuando registres la recepción.");
      }}>
        <Lista titulo="Proveedor" nombre="proveedor" valor={compra?.proveedorId ?? ""} vacia="Elegir" opciones={estado.proveedores.filter(p => p.estado === "activo").map(p => [p.id, p.razonSocial])} />
        <Texto titulo="Fecha del pedido" nombre="fecha" type="date" valor={compra?.fecha ?? hoy()} required />
        <Texto titulo="Llegada prevista (opcional)" nombre="llegada" type="date" valor={compra?.llegada} />
        <EditorLineas opciones={insumos} lineas={lineas} cambiar={setLineas} conCosto />
        <p className={s.totalForm}>Total: <strong>{moneda(total)}</strong></p>
        <Area titulo="Observaciones" nombre="observaciones" valor={compra?.observaciones} />
      </Formulario>
    </Dialogo>
  );
}

function DetalleCompra({ compraId, editar, cerrar }: { compraId: number; editar: (c: Compra) => void; cerrar: () => void }) {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [accion, setAccion] = useState<"recibir" | "cancelar" | null>(null);
  // La misma clave evita sumar dos veces una recepción repetida por error.
  const [clave, setClave] = useState(() => crypto.randomUUID());
  const compra = estado.compras.find(c => c.id === compraId)!;
  const insumo = (id: number) => estado.insumos.find(i => i.id === id)!;
  const abierta = compra.estado === "pedida" || compra.estado === "parcial";

  if (accion === "cancelar") {
    return <Confirmar titulo="Cancelar compra" boton="Cancelar compra" peligro motivo="Motivo" cerrar={() => setAccion(null)}
      detalle="La compra quedará en el historial y ya no se podrá recibir."
      aceptar={async motivo => { await ejecutar("compras.cancelar", { compraId, motivo }); avisar("Compra cancelada."); }} />;
  }
  if (accion === "recibir") {
    return (
      <Dialogo titulo={`Recibir compra #${compra.id}`} cerrar={() => setAccion(null)}>
        <Formulario boton="Confirmar recepción" cancelar={() => setAccion(null)} guardar={async v => {
          await ejecutar("compras.recibir", {
            compraId, clave, depositoId: v.numero("deposito"),
            lineas: compra.lineas.map(l => ({ insumoId: l.insumoId, cantidad: v.numero(`i${l.insumoId}`) })),
          });
          setClave(crypto.randomUUID());
          setAccion(null);
          avisar("Recepción registrada. El stock y el costo promedio se actualizaron.");
        }}>
          <p className={s.consecuencia}>Escribe lo que llegó. Si falta algo, la compra quedará como parcial y podrás recibir el resto después.</p>
          <Lista titulo="Depósito" nombre="deposito" opciones={estado.depositos.filter(d => d.estado === "activo").map(d => [d.id, d.nombre])} />
          {compra.lineas.map(l => {
            const falta = precisar(l.cantidad - l.recibida);
            return <Numero key={l.insumoId} titulo={insumo(l.insumoId).nombre} nombre={`i${l.insumoId}`} valor={falta} max={falta} decimales ayuda={`Faltan ${numero(falta)} ${insumo(l.insumoId).unidad}.`} />;
          })}
        </Formulario>
      </Dialogo>
    );
  }
  return (
    <Dialogo titulo={`Compra #${compra.id}`} cerrar={cerrar}>
      <Insignia estado={compra.estado} />
      <Detalles datos={[
        ["Proveedor", estado.proveedores.find(p => p.id === compra.proveedorId)?.razonSocial], ["Registrada por", compra.responsable],
        ["Fecha", fecha(compra.fecha)], ["Llegada prevista", fecha(compra.llegada)], ["Observaciones", compra.observaciones],
      ]} />
      <Seccion titulo="Insumos">
        <ul className={s.resumenLineas}>{compra.lineas.map(l => <li key={l.insumoId}><span>{insumo(l.insumoId).nombre}<small>Recibido: {numero(l.recibida)} de {numero(l.cantidad)} {insumo(l.insumoId).unidad} · Bs {numero(l.costo)} c/u</small></span><b>{moneda(l.cantidad * l.costo)}</b></li>)}</ul>
      </Seccion>
      {compra.recepciones.length > 0 && (
        <Seccion titulo="Recepciones">
          <ul className={s.resumenLineas}>{compra.recepciones.map(r => <li key={r.clave}><span>{r.lineas.map(l => `${numero(l.cantidad)} de ${insumo(l.insumoId).nombre}`).join(", ")}<small>{fechaHora(r.fecha)} · {r.responsable} · {estado.depositos.find(d => d.id === r.depositoId)?.nombre}</small></span></li>)}</ul>
        </Seccion>
      )}
      <footer>
        {compra.estado === "pedida" && puede("compras.gestionar") && <><Boton tipo="peligro" onClick={() => setAccion("cancelar")}>Cancelar compra</Boton><Boton onClick={() => editar(compra)}>Editar</Boton></>}
        {abierta && puede("compras.recibir") && <Boton tipo="principal" onClick={() => setAccion("recibir")}>Registrar recepción</Boton>}
      </footer>
    </Dialogo>
  );
}
