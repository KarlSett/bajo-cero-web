"use client";
import { useState } from "react";
import { promocionVigente } from "@/negocio/comercial";
import type { EstadoRegistro, Promocion } from "@/negocio/tipos";
import { hoy, sumarDias } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { useNegocio } from "./contexto";
import { fecha, moneda } from "./textos";
import { activoInactivo, Area, Boton, Formulario, Insignia, Lista, Numero, Tabla, Texto } from "./ui";
import s from "./gestion.module.css";

export default function Promociones() {
  const { estado, puede } = useNegocio();
  const [editar, setEditar] = useState<Promocion | "nueva" | null>(null);
  return (
    <section className={base.surface}>
      <Tabla
        filas={[...estado.promociones].reverse()} clave={p => p.id} placeholder="Buscar promoción" buscar={p => `${p.nombre} ${p.descripcion}`}
        filtros={[{ titulo: "Vigencia", opciones: [["si", "Vigentes"], ["no", "No vigentes"]], cumple: (p, x) => promocionVigente(p) === (x === "si") }]}
        accion={puede("promociones.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nueva")}>+ Nueva promoción</Boton>}
        columnas={[
          { titulo: "Promoción", celda: p => <><strong>{p.nombre}</strong><small>{p.descripcion}</small></> },
          { titulo: "Descuento", numero: true, celda: p => <>{p.tipo === "porcentaje" ? `${p.valor} %` : moneda(p.valor)}<small>Desde {p.cantidadMinima} unidades</small></> },
          { titulo: "Productos", numero: true, celda: p => p.productos.length },
          { titulo: "Fechas", celda: p => <>{fecha(p.inicio)} al {fecha(p.fin)}<small>{p.combinable ? "Se puede combinar" : "No se combina"}</small></> },
          { titulo: "Vigencia", celda: p => (promocionVigente(p) ? <Insignia estado="vigente" /> : <Insignia estado="inactivo">No vigente</Insignia>) },
          { titulo: "", celda: p => puede("promociones.gestionar") && <Boton onClick={() => setEditar(p)}>Editar</Boton> },
        ]}
      />
      {editar && <Editar promocion={editar === "nueva" ? null : editar} cerrar={() => setEditar(null)} />}
    </section>
  );
}

function Editar({ promocion: p, cerrar }: { promocion: Promocion | null; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  const [tipo, setTipo] = useState<Promocion["tipo"]>(p?.tipo ?? "porcentaje");
  return (
    <Dialogo titulo={p ? "Editar promoción" : "Nueva promoción"} cerrar={cerrar}>
      <Formulario boton="Guardar promoción" cancelar={cerrar} guardar={async v => {
        await ejecutar("promociones.guardar", {
          id: p?.id ?? 0, nombre: v.texto("nombre"), descripcion: v.texto("descripcion"), tipo, valor: v.numero("valor"),
          productos: v.lista("productos"), cantidadMinima: v.numero("minimo"), inicio: v.texto("inicio"), fin: v.texto("fin"),
          combinable: v.marcado("combinable"), estado: v.opcion<EstadoRegistro>("estado"),
        });
        cerrar();
        avisar("Promoción guardada. Las ventas anteriores no cambian.");
      }}>
        <Texto titulo="Nombre" nombre="nombre" valor={p?.nombre} required />
        <Lista titulo="Estado" nombre="estado" valor={p?.estado ?? "activo"} opciones={activoInactivo} />
        <Lista titulo="Tipo de descuento" nombre="tipo" valor={tipo} opciones={[["porcentaje", "Porcentaje"], ["monto", "Monto fijo por compra"]]} onChange={e => setTipo(e.target.value as Promocion["tipo"])} />
        <Numero titulo={tipo === "porcentaje" ? "Descuento (%)" : "Descuento (Bs)"} nombre="valor" valor={p?.valor} max={tipo === "porcentaje" ? 100 : undefined} decimales />
        <Numero titulo="Cantidad mínima" nombre="minimo" valor={p?.cantidadMinima ?? 1} min={1} ayuda="Suma las unidades de los productos elegidos." />
        <Texto titulo="Desde" nombre="inicio" type="date" valor={p?.inicio ?? hoy()} required />
        <Texto titulo="Hasta" nombre="fin" type="date" valor={p?.fin ?? sumarDias(hoy(), 30)} required />
        <Area titulo="Descripción para el cliente" nombre="descripcion" valor={p?.descripcion} />
        <fieldset className={s.opciones}>
          <legend>Combinación</legend>
          <label><input type="checkbox" name="combinable" defaultChecked={p?.combinable} />Se puede usar junto con otras promociones combinables</label>
        </fieldset>
        <fieldset className={s.opciones}>
          <legend>Productos incluidos</legend>
          {estado.productos.filter(x => x.estado === "activo" || p?.productos.includes(x.id)).map(x => (
            <label key={x.id}><input type="checkbox" name="productos" value={x.id} defaultChecked={p?.productos.includes(x.id)} /><span>{x.nombre}<small>{x.presentacion}</small></span></label>
          ))}
        </fieldset>
      </Formulario>
    </Dialogo>
  );
}
