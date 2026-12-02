"use client";
import { useState } from "react";
import { existenciaInsumo } from "@/negocio/inventario";
import type { OrdenProduccion, Producto } from "@/negocio/tipos";
import { ErrorNegocio, hoy, precisar } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { useNegocio } from "./contexto";
import { Foto } from "./imagen";
import { fecha, fechaHora, moneda, numero, textoEstado } from "./textos";
import { Area, Boton, Confirmar, Detalles, EditorLineas, Formulario, Insignia, Lista, Numero, Pestanas, Seccion, Tabla, Texto, type LineaEditable, type Opcion } from "./ui";
import s from "./gestion.module.css";

export default function Produccion() {
  return (
    <section className={base.surface}>
      <Pestanas opciones={["Órdenes", "Recetas"]}>{activa => (activa === "Órdenes" ? <Ordenes /> : <Recetas />)}</Pestanas>
    </section>
  );
}

function Ordenes() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [nueva, setNueva] = useState(false);
  const [abierta, setAbierta] = useState(0);
  const producto = (id: string) => estado.productos.find(p => p.id === id)!;
  const conReceta = estado.productos.filter(p => p.estado === "activo" && p.receta.length);
  return (
    <>
      <Tabla
        filas={[...estado.ordenes].reverse()} clave={o => o.id} placeholder="Buscar por número, producto o lote"
        buscar={o => `${o.id} ${producto(o.productoId).nombre} ${o.codigoLote} ${fecha(o.planificada)}`}
        filtros={[{ titulo: "Estado", opciones: ["planificada", "en_proceso", "completada", "cancelada"].map(e => [e, textoEstado(e)] as Opcion), cumple: (o, x) => o.estado === x }]}
        accion={puede("produccion.gestionar") && <Boton tipo="principal" onClick={() => setNueva(true)}>+ Nueva orden</Boton>}
        vacio="Crea una orden con un producto que tenga receta."
        columnas={[
          { titulo: "Orden", celda: o => <><strong>#{o.id}</strong><small>{o.codigoLote}</small></> },
          { titulo: "Producto", celda: o => <div className={s.conFoto}><Foto src={producto(o.productoId).imagen} /><span><strong>{producto(o.productoId).nombre}</strong><small>{producto(o.productoId).presentacion}</small></span></div> },
          { titulo: "Fecha", celda: o => fecha(o.planificada) },
          { titulo: "Cantidad", numero: true, celda: o => <>{o.cantidad}{o.estado === "completada" && <small>{o.aprobadas} aprobadas</small>}</> },
          { titulo: "Estado", celda: o => <Insignia estado={o.estado} /> },
          { titulo: "", celda: o => <Boton onClick={() => setAbierta(o.id)}>Ver orden</Boton> },
        ]}
      />
      {nueva && (
        <Dialogo titulo="Nueva orden de producción" cerrar={() => setNueva(false)}>
          <Formulario boton="Crear orden" cancelar={() => setNueva(false)} guardar={async v => {
            await ejecutar("produccion.crear", {
              productoId: v.texto("producto"), cantidad: v.numero("cantidad"), planificada: v.texto("fecha"), observaciones: v.texto("observaciones"),
            });
            setNueva(false);
            avisar("Orden creada. Los insumos se descontarán al iniciarla.");
          }}>
            <Lista titulo="Producto" nombre="producto" vacia="Elegir" opciones={conReceta.map(p => [p.id, `${p.nombre} · ${p.presentacion}`])} ayuda="Solo aparecen los productos con receta." />
            <Numero titulo="Cantidad a producir" nombre="cantidad" min={1} />
            <Texto titulo="Fecha planificada" nombre="fecha" type="date" valor={hoy()} required />
            <Area titulo="Observaciones" nombre="observaciones" />
          </Formulario>
        </Dialogo>
      )}
      {abierta > 0 && <DetalleOrden ordenId={abierta} cerrar={() => setAbierta(0)} />}
    </>
  );
}

function DetalleOrden({ ordenId, cerrar }: { ordenId: number; cerrar: () => void }) {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [accion, setAccion] = useState<"iniciar" | "consumir" | "completar" | "cancelar" | null>(null);
  const orden = estado.ordenes.find(o => o.id === ordenId)!;
  const producto = estado.productos.find(p => p.id === orden.productoId)!;
  const volver = () => setAccion(null);

  if (accion === "iniciar") {
    return <Confirmar titulo="Iniciar producción" boton="Descontar insumos e iniciar" cerrar={volver}
      detalle="Se comprobarán todos los insumos y se descontarán. Si falta alguno, la orden no empezará y se creará una alerta."
      aceptar={async () => {
        const faltantes = await ejecutar("produccion.iniciar", { ordenId });
        if (faltantes.length) throw new ErrorNegocio(`No se puede iniciar. ${faltantes.join("; ")}.`);
        avisar("Producción iniciada.");
      }} />;
  }
  if (accion === "cancelar") {
    return <Confirmar titulo="Cancelar producción" boton="Cancelar orden" peligro motivo="Motivo" cerrar={volver}
      detalle={orden.estado === "en_proceso" ? "Todos los insumos descontados volverán al inventario. Cancela solo si se pueden recuperar." : "La orden quedará cancelada y no cambiará el inventario."}
      aceptar={async motivo => { await ejecutar("produccion.cancelar", { ordenId, motivo }); avisar("Orden cancelada."); }} />;
  }
  if (accion === "consumir") {
    return (
      <Dialogo titulo="Consumo adicional" cerrar={volver}>
        <Formulario boton="Registrar consumo" cancelar={volver} guardar={async v => {
          await ejecutar("produccion.consumir", { ordenId, insumoId: v.numero("insumo"), cantidad: v.numero("cantidad") });
          volver();
          avisar("Consumo registrado.");
        }}>
          <Lista titulo="Insumo" nombre="insumo" opciones={estado.insumos.map(i => [i.id, `${i.nombre} (hay ${numero(existenciaInsumo(estado, i.id))} ${i.unidad})`])} />
          <Numero titulo="Cantidad extra" nombre="cantidad" decimales />
        </Formulario>
      </Dialogo>
    );
  }
  if (accion === "completar") return <Completar orden={orden} producto={producto} cerrar={volver} />;

  const gestiona = puede("produccion.gestionar");
  return (
    <Dialogo titulo={`Orden #${orden.id}`} cerrar={cerrar}>
      <div className={base.actions}><Insignia estado={orden.estado} /><span className={base.badge}>Lote {orden.codigoLote}</span></div>
      <Detalles datos={[
        ["Producto", `${producto.nombre} · ${producto.presentacion}`], ["Cantidad planificada", orden.cantidad],
        ["Fecha planificada", fecha(orden.planificada)], ["Responsable", orden.responsable],
        ["Inicio", orden.inicio && fechaHora(orden.inicio)], ["Fin", orden.fin && fechaHora(orden.fin)],
        ...(orden.estado === "completada" ? [
          ["Aprobadas", String(orden.aprobadas)], ["Rechazadas o perdidas", `${orden.rechazadas}${orden.motivoPerdida && ` · ${orden.motivoPerdida}`}`],
          ["Costo total", moneda(orden.costoTotal)],
          ["Costo por unidad", orden.costoUnitario === null ? "Sin unidades aprobadas: pérdida" : `Bs ${numero(orden.costoUnitario)}`],
        ] as const : []),
        ["Observaciones", orden.observaciones],
      ]} />
      <Seccion titulo="Insumos" accion={gestiona && orden.estado === "en_proceso" && <Boton onClick={() => setAccion("consumir")}>+ Consumo adicional</Boton>}>
        <ul className={s.resumenLineas}>
          {orden.insumos.map(linea => {
            const insumo = estado.insumos.find(i => i.id === linea.insumoId)!;
            const falta = precisar(linea.prevista - existenciaInsumo(estado, insumo.id));
            return (
              <li key={insumo.id}>
                <span>{insumo.nombre}<small>Previsto: {numero(linea.prevista)} {insumo.unidad} · Usado: {numero(linea.consumida)}</small></span>
                {orden.estado === "planificada" && <Insignia estado={falta > 0 ? "fallido" : "activo"}>{falta > 0 ? `Faltan ${numero(falta)}` : "Alcanza"}</Insignia>}
              </li>
            );
          })}
        </ul>
      </Seccion>
      {gestiona && (orden.estado === "planificada" || orden.estado === "en_proceso") && (
        <footer>
          <Boton tipo="peligro" onClick={() => setAccion("cancelar")}>Cancelar orden</Boton>
          {orden.estado === "planificada"
            ? <Boton tipo="principal" onClick={() => setAccion("iniciar")}>Iniciar producción</Boton>
            : <Boton tipo="principal" onClick={() => setAccion("completar")}>Registrar resultado</Boton>}
        </footer>
      )}
    </Dialogo>
  );
}

function Completar({ orden, producto, cerrar }: { orden: OrdenProduccion; producto: Producto; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  return (
    <Dialogo titulo={`Resultado de la orden #${orden.id}`} cerrar={cerrar}>
      <Formulario boton="Finalizar e ingresar al inventario" cancelar={cerrar} guardar={async v => {
        await ejecutar("produccion.completar", {
          ordenId: orden.id, aprobadas: v.numero("aprobadas"), rechazadas: v.numero("rechazadas"), motivoPerdida: v.texto("motivo"),
          elaboracion: v.texto("elaboracion"), vencimiento: v.texto("vencimiento"), depositoId: v.numero("deposito"),
        });
        cerrar();
        avisar("Producción completada. Las unidades aprobadas ya están en el inventario.");
      }}>
        <p className={s.consecuencia}>Solo ingresan las unidades aprobadas, con el lote {orden.codigoLote}. Esta acción no se puede repetir.</p>
        <Numero titulo="Unidades aprobadas" nombre="aprobadas" valor={orden.cantidad} />
        <Numero titulo="Rechazadas o perdidas" nombre="rechazadas" valor={0} />
        <Texto titulo="Motivo de la pérdida (si hubo)" nombre="motivo" ancho />
        <Texto titulo="Fecha de elaboración" nombre="elaboracion" type="date" valor={hoy()} max={hoy()} required />
        {/* Si no se aprueba ninguna unidad, no hay lote que pueda vencer. La regla lo valida al guardar. */}
        {producto.vence && <Texto titulo="Fecha de vencimiento" nombre="vencimiento" type="date" min={hoy()} ayuda="Obligatoria si hay unidades aprobadas." />}
        <Lista titulo="Depósito de destino" nombre="deposito" opciones={estado.depositos.filter(d => d.estado === "activo").map(d => [d.id, d.nombre])} />
      </Formulario>
    </Dialogo>
  );
}

function Recetas() {
  const { estado, puede } = useNegocio();
  const [editar, setEditar] = useState<Producto | null>(null);
  return (
    <>
      <Tabla
        filas={estado.productos.filter(p => p.estado === "activo")} clave={p => p.id} placeholder="Buscar producto" buscar={p => `${p.nombre} ${p.presentacion}`}
        filtros={[{ titulo: "Receta", opciones: [["si", "Con receta"], ["no", "Sin receta"]], cumple: (p, x) => (x === "si") === p.receta.length > 0 }]}
        columnas={[
          { titulo: "Producto", celda: p => <div className={s.conFoto}><Foto src={p.imagen} /><span><strong>{p.nombre}</strong><small>{p.presentacion}</small></span></div> },
          { titulo: "Insumos por unidad de venta", celda: p => p.receta.map(l => `${numero(l.cantidad)} × ${estado.insumos.find(i => i.id === l.insumoId)?.nombre}`).join(", ") || "Sin receta" },
          { titulo: "", celda: p => puede("produccion.gestionar") && <Boton onClick={() => setEditar(p)}>{p.receta.length ? "Editar receta" : "Crear receta"}</Boton> },
        ]}
      />
      {editar && <EditarReceta producto={editar} cerrar={() => setEditar(null)} />}
    </>
  );
}

function EditarReceta({ producto, cerrar }: { producto: Producto; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  const [lineas, setLineas] = useState<LineaEditable[]>(
    producto.receta.length ? producto.receta.map(l => ({ id: String(l.insumoId), cantidad: String(l.cantidad), costo: "" })) : [{ id: "", cantidad: "", costo: "" }],
  );
  return (
    <Dialogo titulo={`Receta: ${producto.nombre}`} cerrar={cerrar}>
      <Formulario boton="Guardar receta" cancelar={cerrar} guardar={async () => {
        await ejecutar("productos.receta", { productoId: producto.id, receta: lineas.map(l => ({ insumoId: Number(l.id), cantidad: Number(l.cantidad) })) });
        cerrar();
        avisar("Receta guardada. Las órdenes anteriores no cambian.");
      }}>
        <p className={s.consecuencia}>Indica lo necesario para fabricar una unidad de venta: {producto.presentacion}.</p>
        <EditorLineas opciones={estado.insumos.filter(i => i.estado === "activo").map(i => [i.id, `${i.nombre} (${i.unidad})`])} lineas={lineas} cambiar={setLineas} />
      </Formulario>
    </Dialogo>
  );
}
