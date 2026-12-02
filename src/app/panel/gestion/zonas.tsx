"use client";
import { useState } from "react";
import { tarifaVigente } from "@/negocio/comercial";
import type { EstadoRegistro, Punto, Zona } from "@/negocio/tipos";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import { useNegocio } from "./contexto";
import Mapa from "./mapa";
import { fechaHora, moneda } from "./textos";
import { activoInactivo, Area, Boton, Formulario, Insignia, Lista, Numero, Seccion, Tabla, Texto } from "./ui";
import s from "./gestion.module.css";

export default function Zonas() {
  const { estado, puede } = useNegocio();
  const [editar, setEditar] = useState<Zona | "nueva" | null>(null);
  return (
    <section className={base.surface}>
      <Tabla
        filas={estado.zonas} clave={z => z.id} placeholder="Buscar zona" buscar={z => `${z.nombre} ${z.descripcion}`}
        filtros={[{ titulo: "Estado", opciones: activoInactivo, cumple: (z, x) => z.estado === x }]}
        accion={puede("zonas.gestionar") && <Boton tipo="principal" onClick={() => setEditar("nueva")}>+ Nueva zona</Boton>}
        columnas={[
          { titulo: "Zona", celda: z => <><strong>{z.nombre}</strong><small>{z.descripcion}</small></> },
          { titulo: "Envío", numero: true, celda: z => moneda(tarifaVigente(estado, z.id)?.costo ?? 0) },
          { titulo: "Estado", celda: z => <Insignia estado={z.estado} /> },
          { titulo: "", celda: z => puede("zonas.gestionar") && <Boton onClick={() => setEditar(z)}>Editar</Boton> },
        ]}
      />
      <Mapa descripcion="Zonas de entrega activas" zonas={estado.zonas.filter(z => z.estado === "activo").map(z => z.limites)} />
      {editar && <EditarZona zona={editar === "nueva" ? null : editar} cerrar={() => setEditar(null)} />}
    </section>
  );
}

function EditarZona({ zona, cerrar }: { zona: Zona | null; cerrar: () => void }) {
  const { estado, ejecutar, avisar } = useNegocio();
  const [limites, setLimites] = useState<Punto[]>(zona?.limites ?? []);
  const tarifas = estado.tarifas.filter(t => t.zonaId === zona?.id).reverse();
  return (
    <Dialogo titulo={zona ? "Editar zona" : "Nueva zona"} cerrar={cerrar}>
      <Formulario boton="Guardar zona" cancelar={cerrar} guardar={async v => {
        await ejecutar("zonas.guardar", {
          id: zona?.id ?? 0, nombre: v.texto("nombre"), descripcion: v.texto("descripcion"), limites,
          estado: v.opcion<EstadoRegistro>("estado"), costo: v.numero("costo"),
        });
        cerrar();
        avisar("Zona guardada. Los pedidos anteriores conservan su costo de envío.");
      }}>
        <Texto titulo="Nombre" nombre="nombre" valor={zona?.nombre} required />
        <Numero titulo="Costo de envío (Bs)" nombre="costo" valor={zona ? tarifaVigente(estado, zona.id)?.costo : ""} decimales />
        <Lista titulo="Estado" nombre="estado" valor={zona?.estado ?? "activo"} opciones={activoInactivo} />
        <Area titulo="Descripción" nombre="descripcion" valor={zona?.descripcion} />
        <div className={s.campoMapa}>
          <div>
            <strong>Límites de la zona</strong>
            <span className={base.actions}>
              <Boton disabled={!limites.length} onClick={() => setLimites(limites.slice(0, -1))}>Deshacer punto</Boton>
              <Boton disabled={!limites.length} onClick={() => setLimites([])}>Empezar de nuevo</Boton>
            </span>
          </div>
          <Mapa descripcion="Mapa para dibujar la zona" puntos={limites} zonas={limites.length > 2 ? [limites] : []} elegir={punto => setLimites([...limites, punto])} />
          <p role="status">Pulsa el mapa en orden, siguiendo el borde de la zona. Llevas {limites.length} puntos (mínimo 3).</p>
        </div>
      </Formulario>
      {tarifas.length > 0 && (
        <Seccion titulo="Historial de tarifas">
          <ul className={s.resumenLineas}>{tarifas.map(t => <li key={t.id}><span>{moneda(t.costo)}<small>Desde {fechaHora(t.inicio)}{t.fin && ` hasta ${fechaHora(t.fin)}`}</small></span>{!t.fin && <Insignia estado="vigente" />}</li>)}</ul>
        </Seccion>
      )}
    </Dialogo>
  );
}
