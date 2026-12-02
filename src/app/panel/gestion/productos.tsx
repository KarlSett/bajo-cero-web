"use client";
import { useState } from "react";
import { categorias, productos as catalogo } from "@/app/tienda/datos";
import { disponible } from "@/negocio/inventario";
import type { EstadoRegistro, Familia, Producto } from "@/negocio/tipos";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { useNegocio } from "./contexto";
import { Foto, SubirImagen } from "./imagen";
import { moneda } from "./textos";
import { activoInactivo, Area, Boton, Campo, Formulario, Insignia, Lista, Numero, Pestanas, Tabla, Texto, type Opcion } from "./ui";
import s from "./gestion.module.css";

const fotosOficiales = [...new Set(catalogo.map(p => p.imagen))];

export default function Productos() {
  return (
    <section className={base.surface}>
      <Pestanas opciones={["Productos", "Familias"]}>
        {activa => (activa === "Productos" ? <ListaProductos /> : <Familias />)}
      </Pestanas>
    </section>
  );
}

function ListaProductos() {
  const { estado, puede } = useNegocio();
  const [editar, setEditar] = useState<Producto | "nuevo" | null>(null);
  const familias = estado.familias.map(f => [f.id, f.nombre] as Opcion);
  return (
    <>
      <Tabla
        filas={estado.productos} clave={p => p.id} placeholder="Buscar producto o presentación"
        buscar={p => `${p.nombre} ${p.presentacion} ${p.categoria}`}
        filtros={[
          { titulo: "Familia", opciones: familias, cumple: (p, x) => p.familias.includes(Number(x)) },
          { titulo: "Categoría", opciones: categorias.slice(1).map(c => [c, c] as Opcion), cumple: (p, x) => p.categoria === x },
          { titulo: "Estado", opciones: activoInactivo, cumple: (p, x) => p.estado === x },
        ]}
        accion={puede("productos.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nuevo")}>+ Nuevo producto</Boton>}
        columnas={[
          { titulo: "Producto", celda: p => <div className={s.conFoto}><Foto src={p.imagen} /><span><strong>{p.nombre}</strong><small>{p.presentacion}</small></span></div> },
          { titulo: "Categoría", celda: p => p.categoria },
          { titulo: "Precio", numero: true, celda: p => moneda(p.precio) },
          { titulo: "Disponible", numero: true, celda: p => <>{disponible(estado, p.id)}<small>Mínimo: {p.minimo}</small></> },
          { titulo: "Estado", celda: p => <Insignia estado={p.estado} /> },
          { titulo: "", celda: p => puede("productos.gestionar") && <Boton onClick={() => setEditar(p)}>Editar</Boton> },
        ]}
      />
      {editar && <EditarProducto producto={editar === "nuevo" ? null : editar} cerrar={() => setEditar(null)} />}
    </>
  );
}

function EditarProducto({ producto: p, cerrar }: { producto: Producto | null; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  const [imagen, setImagen] = useState(p?.imagen ?? "");
  const [vence, setVence] = useState(p?.vence ?? true);
  return (
    <Dialogo titulo={p ? "Editar producto" : "Nuevo producto"} cerrar={cerrar}>
      <Formulario boton="Guardar producto" cancelar={cerrar} guardar={async v => {
        await ejecutar("productos.guardar", {
          id: p?.id ?? "", nombre: v.texto("nombre"), descripcion: v.texto("descripcion"), categoria: v.texto("categoria"),
          presentacion: v.texto("presentacion"), unidadVenta: v.texto("unidad"), pesoKg: v.numero("peso"), precio: v.numero("precio"),
          imagen, pagina: p?.pagina ?? 1, etiqueta: p?.etiqueta, minimo: v.numero("minimo"), vence,
          diasAlerta: vence ? v.numero("dias") : 0, retornable: v.marcado("retornable"),
          familias: v.lista("familias").map(Number), estado: v.opcion<EstadoRegistro>("estado"),
        });
        cerrar();
        avisar("Producto guardado. El catálogo ya muestra los cambios.");
      }}>
        <Texto titulo="Nombre" nombre="nombre" valor={p?.nombre} required />
        <Texto titulo="Presentación" nombre="presentacion" valor={p?.presentacion} placeholder="Pack de 6 unidades" required />
        <Lista titulo="Categoría" nombre="categoria" valor={p?.categoria} opciones={categorias.slice(1).map(c => [c, c] as const)} />
        <Texto titulo="Unidad de venta" nombre="unidad" valor={p?.unidadVenta ?? "Unidad"} required />
        <Numero titulo="Precio (Bs)" nombre="precio" valor={p?.precio} decimales />
        <Numero titulo="Peso por unidad de venta (kg)" nombre="peso" valor={p?.pesoKg} decimales ayuda="Se usa para no sobrecargar los vehículos." />
        <Numero titulo="Existencia mínima" nombre="minimo" valor={p?.minimo ?? 10} ayuda="Las existencias se cambian desde Inventario." />
        <Lista titulo="Estado" nombre="estado" valor={p?.estado ?? "activo"} opciones={activoInactivo} ayuda="Si está inactivo, no aparece en la tienda." />
        <Area titulo="Descripción" nombre="descripcion" valor={p?.descripcion} />
        <fieldset className={s.opciones}>
          <legend>Características</legend>
          <label><input type="checkbox" checked={vence} onChange={e => setVence(e.target.checked)} />Tiene fecha de vencimiento</label>
          <label><input type="checkbox" name="retornable" defaultChecked={p?.retornable} />Usa envase retornable</label>
        </fieldset>
        {vence && <Numero titulo="Avisar antes de vencer (días)" nombre="dias" valor={p?.diasAlerta || 20} min={1} />}
        <fieldset className={s.opciones}>
          <legend>Familias</legend>
          {estado.familias.filter(f => f.estado === "activo" || p?.familias.includes(f.id)).map(f => (
            <label key={f.id}><input type="checkbox" name="familias" value={f.id} defaultChecked={p?.familias.includes(f.id)} />{f.nombre}</label>
          ))}
        </fieldset>
        <fieldset className={s.fotos}>
          <legend>Foto del catálogo oficial</legend>
          {fotosOficiales.map(src => (
            <button key={src} type="button" aria-label={`Usar la foto ${src.split("/").pop()?.replace(".webp", "")}`} aria-pressed={imagen === src} onClick={() => setImagen(src)}><Foto src={src} lado={56} /></button>
          ))}
        </fieldset>
        <SubirImagen titulo="O sube otra foto" valor={imagen.startsWith("data:") ? imagen : ""} cambiar={setImagen} />
      </Formulario>
    </Dialogo>
  );
}

function Familias() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [editar, setEditar] = useState<Familia | "nueva" | null>(null);
  const familia = editar === "nueva" ? null : editar;
  return (
    <>
      <Tabla
        filas={estado.familias} clave={f => f.id} placeholder="Buscar familia" buscar={f => `${f.nombre} ${f.descripcion}`}
        accion={puede("productos.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nueva")}>+ Nueva familia</Boton>}
        columnas={[
          { titulo: "Familia", celda: f => <><strong>{f.nombre}</strong><small>{f.descripcion}</small></> },
          { titulo: "Productos", numero: true, celda: f => estado.productos.filter(p => p.familias.includes(f.id)).length },
          { titulo: "Estado", celda: f => <Insignia estado={f.estado} /> },
          { titulo: "", celda: f => puede("productos.gestionar") && <Boton onClick={() => setEditar(f)}>Editar</Boton> },
        ]}
      />
      {editar && (
        <Dialogo titulo={familia ? "Editar familia" : "Nueva familia"} cerrar={() => setEditar(null)}>
          <Formulario boton="Guardar familia" cancelar={() => setEditar(null)} guardar={async v => {
            await ejecutar("familias.guardar", { id: familia?.id ?? 0, nombre: v.texto("nombre"), descripcion: v.texto("descripcion"), estado: v.opcion<EstadoRegistro>("estado") });
            setEditar(null);
            avisar("Familia guardada.");
          }}>
            <Texto titulo="Nombre" nombre="nombre" valor={familia?.nombre} required />
            <Lista titulo="Estado" nombre="estado" valor={familia?.estado ?? "activo"} opciones={activoInactivo} />
            <Area titulo="Descripción" nombre="descripcion" valor={familia?.descripcion} />
            <Campo titulo="Productos" ayuda="Para agregar o quitar productos, edita cada producto."><output>{estado.productos.filter(p => familia && p.familias.includes(familia.id)).map(p => p.nombre).join(", ") || "Ninguno"}</output></Campo>
          </Formulario>
        </Dialogo>
      )}
    </>
  );
}
