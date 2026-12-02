"use client";
import { useMemo, useState } from "react";
import { alertasActivas } from "@/negocio/alertas";
import { resumenCliente, ventasConfirmadas } from "@/negocio/comercial";
import { generarReporte, reportes, type Celda, type Filtros } from "@/negocio/reportes";
import type { Auditoria as Registro } from "@/negocio/tipos";
import { hoy, redondear, sumar, sumarDias } from "@/negocio/util";
import base from "../centro.module.css";
import Dialogo from "../dialogo";
import Link from "../enlace-panel";
import { useNegocio } from "./contexto";
import { descargarExcel } from "./excel";
import type { Grupo } from "./marco-panel";
import { fechaHora, moneda, numero } from "./textos";
import { Area, Boton, Campo, Detalles, Formulario, Insignia, Tabla, type Opcion } from "./ui";
import s from "./gestion.module.css";

type Enlace = (vista: string) => string;

export function Inicio({ grupos, enlace }: { grupos: Grupo[]; enlace: Enlace }) {
  const { estado, actor, puede } = useNegocio();
  const alertas = puede("alertas.leer") ? alertasActivas(estado) : [];
  const ventasHoy = ventasConfirmadas(estado, hoy(), hoy());
  const terminados = ["entregado", "retirado", "cancelado"];
  const indicadores = [
    { permiso: "ventas.leer", vista: "ventas", titulo: "Vendido hoy", valor: moneda(sumar(ventasHoy, v => v.total)), nota: `${ventasHoy.length} ventas confirmadas` },
    { permiso: "pedidos.leer", vista: "pedidos", titulo: "Pedidos pendientes", valor: estado.pedidos.filter(p => !terminados.includes(p.estado)).length, nota: "Sin terminar" },
    { permiso: "reparto.leer", vista: "reparto", titulo: "Entregas en curso", valor: estado.entregas.filter(e => ["asignada", "en_camino", "en_atencion"].includes(e.estado)).length, nota: "Con un repartidor" },
    { permiso: "ventas.leer", vista: "clientes", titulo: "Por cobrar", valor: moneda(sumar(estado.clientes, c => resumenCliente(estado, c.id).deuda)), nota: "De ventas entregadas" },
    { permiso: "ventas.leer", vista: "ventas", titulo: "Reembolsos", valor: moneda(sumar(estado.reembolsos.filter(r => r.estado === "pendiente"), r => r.importe)), nota: "Por devolver" },
    { permiso: "alertas.leer", vista: "alertas", titulo: "Alertas", valor: alertas.length, nota: `${alertas.filter(a => a.urgente).length} urgentes` },
  ].filter(i => puede(i.permiso) && grupos.some(g => g.modulos.some(m => m.id === i.vista)));
  return (
    <>
      <section className={base.hero}>
        <p className={base.etiqueta}>Resumen de hoy</p>
        <h2>Hola, {actor.nombre.split(" ")[0]}.</h2>
        <p>Aquí ves lo importante del día y las secciones que puedes usar.</p>
      </section>
      <div className={s.tablero}>
        {indicadores.map(i => <Link key={i.titulo} href={enlace(i.vista)}><span>{i.titulo}</span><strong>{i.valor}</strong><small>{i.nota}</small></Link>)}
      </div>
      <div className={s.dosColumnas}>
        {puede("ventas.leer") && <VentasSemana />}
        {puede("alertas.leer") && (
          <section className={base.surface}>
            <div className={base.row}><h2>Necesita atención</h2><Link href={enlace("alertas")}>Ver todas</Link></div>
            <ul className={s.resumenLineas}>
              {alertas.slice(0, 5).map(a => <li key={a.clave}><span><b>{a.tipo}</b><small>{a.texto}</small></span>{a.urgente && <Insignia estado="vencido">Urgente</Insignia>}</li>)}
              {!alertas.length && <li>Todo está en orden.</li>}
            </ul>
          </section>
        )}
      </div>
      {grupos.map(grupo => (
        <section key={grupo.nombre} className={s.accesos}>
          <h2>{grupo.nombre}</h2>
          <div>{grupo.modulos.map(m => <Link key={m.id} href={enlace(m.id)}><strong>{m.titulo}</strong><span>{m.detalle}</span></Link>)}</div>
        </section>
      ))}
    </>
  );
}

function VentasSemana() {
  const { estado } = useNegocio();
  const dias = Array.from({ length: 7 }, (_, i) => {
    const fecha = sumarDias(hoy(), i - 6);
    return { fecha, total: redondear(sumar(ventasConfirmadas(estado, fecha, fecha), v => v.total)) };
  });
  const maximo = Math.max(1, ...dias.map(d => d.total));
  const nombre = (fecha: string) => new Date(`${fecha}T12:00:00Z`).toLocaleDateString("es-BO", { weekday: "short", timeZone: "UTC" });
  return (
    <section className={base.surface}>
      <h2>Ventas de los últimos 7 días</h2>
      <ol className={s.barras}>
        {dias.map(d => (
          <li key={d.fecha} aria-label={`${nombre(d.fecha)}: ${moneda(d.total)}`}>
            <b>{d.total ? numero(d.total) : "—"}</b>
            <i style={{ height: `${Math.max(2, (d.total / maximo) * 100)}px` }} />
            <span>{nombre(d.fecha)}</span>
          </li>
        ))}
      </ol>
      <small>Importes en bolivianos (Bs).</small>
    </section>
  );
}

export function Alertas({ enlace }: { enlace: Enlace }) {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [clave, setClave] = useState("");
  const alertas = alertasActivas(estado);
  const atencion = (id: string) => estado.atenciones.findLast(a => a.clave === id);
  return (
    <section className={base.surface}>
      <p className={base.notice}>Una alerta atendida sigue aquí hasta que se resuelva su causa.</p>
      <Tabla
        filas={alertas} clave={a => a.clave} placeholder="Buscar alerta" buscar={a => `${a.tipo} ${a.texto}`}
        filtros={[
          { titulo: "Tipo", opciones: [...new Set(alertas.map(a => a.tipo))].map(t => [t, t] as Opcion), cumple: (a, x) => a.tipo === x },
          { titulo: "Atención", opciones: [["si", "Atendidas"], ["no", "Sin atender"]], cumple: (a, x) => !!atencion(a.clave) === (x === "si") },
        ]}
        vacio="No hay alertas activas."
        columnas={[
          { titulo: "Alerta", celda: a => <><strong>{a.tipo}</strong><small>{a.texto}</small></> },
          { titulo: "Prioridad", celda: a => (a.urgente ? <Insignia estado="vencido">Urgente</Insignia> : <Insignia estado="parcial">Revisar</Insignia>) },
          { titulo: "Última atención", celda: a => {
            const ultima = atencion(a.clave);
            return ultima ? <>{ultima.observacion}<small>{ultima.responsable} · {fechaHora(ultima.fecha)}</small></> : "Sin atender";
          } },
          { titulo: "", celda: a => <div className={base.actions}><Link className={base.secondary} href={enlace(a.vista)}>Ir a la sección</Link>{puede("alertas.atender") && <Boton tipo="principal" onClick={() => setClave(a.clave)}>Atender</Boton>}</div> },
        ]}
      />
      {clave && (
        <Dialogo titulo="Atender alerta" cerrar={() => setClave("")}>
          <Formulario boton="Guardar atención" cancelar={() => setClave("")} guardar={async v => {
            await ejecutar("alertas.atender", { clave, observacion: v.texto("observacion") });
            setClave("");
            avisar("Atención registrada.");
          }}>
            <p className={s.consecuencia}>{alertas.find(a => a.clave === clave)?.texto}</p>
            <Area titulo="¿Qué hiciste o qué harás?" nombre="observacion" required />
          </Formulario>
        </Dialogo>
      )}
    </section>
  );
}

const FILAS_VISIBLES = 100;

export function Reportes() {
  const { estado, puede } = useNegocio();
  const permitidos = Object.entries(reportes).filter(([, r]) => puede(r.permiso));
  const [tipo, setTipo] = useState(permitidos[0]?.[0] ?? "");
  const [filtros, setFiltros] = useState<Filtros>({ desde: sumarDias(hoy(), -30), hasta: hoy(), buscar: "", orden: "unidades" });
  const [imprimir, setImprimir] = useState(false);
  const elegido = permitidos.find(([id]) => id === tipo)?.[1];
  const error = elegido?.usaFechas && filtros.desde > filtros.hasta ? "La fecha «desde» no puede ser posterior a «hasta»." : "";
  const reporte = useMemo(
    () => (elegido && !error ? generarReporte(estado, tipo, { ...filtros, desde: filtros.desde || "0000", hasta: filtros.hasta || "9999" }) : null),
    [elegido, error, estado, filtros, tipo],
  );
  const cambiar = (cambio: Partial<Filtros>) => setFiltros({ ...filtros, ...cambio });
  const mostrar = (valor: Celda) => (typeof valor === "number" ? numero(valor) : valor.replaceAll("_", " "));

  if (!elegido) return <section className={base.surface}><p>Tu rol no tiene reportes disponibles.</p></section>;
  return (
    <section className={base.surface}>
      <div className={`${base.form} ${s.filtrosReporte}`} data-no-imprimir>
        <Campo titulo="Reporte" ayuda={elegido.detalle}>
          <select value={tipo} onChange={e => setTipo(e.target.value)}>{permitidos.map(([id, r]) => <option key={id} value={id}>{r.nombre}</option>)}</select>
        </Campo>
        {elegido.usaFechas && <Campo titulo="Desde"><input type="date" value={filtros.desde} onChange={e => cambiar({ desde: e.target.value })} /></Campo>}
        {elegido.usaFechas && <Campo titulo="Hasta (incluye ese día)"><input type="date" value={filtros.hasta} onChange={e => cambiar({ hasta: e.target.value })} /></Campo>}
        {tipo === "masVendidos" && (
          <Campo titulo="Ordenar por">
            <select value={filtros.orden} onChange={e => cambiar({ orden: e.target.value as Filtros["orden"] })}><option value="unidades">Unidades</option><option value="importe">Importe neto</option></select>
          </Campo>
        )}
        <Campo titulo="Buscar en el reporte"><input type="search" value={filtros.buscar} onChange={e => cambiar({ buscar: e.target.value })} placeholder="Producto, cliente, proveedor…" /></Campo>
      </div>
      {error && <p className={base.error} role="alert">{error}</p>}
      {reporte && (
        <>
          <div className={base.row} data-no-imprimir>
            <span>{reporte.filas.length} filas</span>
            <div className={base.actions}>
              <Boton disabled={!reporte.filas.length} onClick={() => setImprimir(true)}>Vista para PDF</Boton>
              <Boton tipo="principal" disabled={!reporte.filas.length} onClick={() => descargarExcel(`bajo-cero-${tipo}-${hoy()}`, reporte)}>Descargar Excel</Boton>
            </div>
          </div>
          {reporte.filas.length ? <TablaReporte columnas={reporte.columnas} filas={reporte.filas.slice(0, FILAS_VISIBLES)} mostrar={mostrar} /> : (
            <div className={base.empty}><strong>No hay datos</strong>Prueba con otras fechas u otra búsqueda.</div>
          )}
          {reporte.filas.length > FILAS_VISIBLES && <p>Se muestran las primeras {FILAS_VISIBLES} filas. Excel y PDF las incluyen todas.</p>}
          {imprimir && (
            <Dialogo titulo={elegido.nombre} cerrar={() => setImprimir(false)}>
              <article className={s.comprobante} data-imprimir>
                <header><div><strong>Bajo Cero · {elegido.nombre}</strong><span>{elegido.usaFechas ? `Del ${filtros.desde || "inicio"} al ${filtros.hasta || "final"}` : `Al ${hoy()}`}{filtros.buscar && ` · Búsqueda: ${filtros.buscar}`}</span></div></header>
                <TablaReporte columnas={reporte.columnas} filas={reporte.filas} mostrar={mostrar} />
              </article>
              <footer><Boton tipo="principal" onClick={() => window.print()}>Imprimir o guardar en PDF</Boton></footer>
            </Dialogo>
          )}
        </>
      )}
    </section>
  );
}

function TablaReporte({ columnas, filas, mostrar }: { columnas: string[]; filas: Celda[][]; mostrar: (valor: Celda) => string }) {
  return (
    <div className={base.table}>
      <table>
        <thead><tr>{columnas.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{filas.map((fila, i) => <tr key={i}>{fila.map((valor, n) => <td key={n} data-numero={typeof valor === "number" || undefined}>{mostrar(valor)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function Auditoria() {
  const { estado } = useNegocio();
  const [registro, setRegistro] = useState<Registro | null>(null);
  const opciones = (campo: "entidad" | "responsable") => [...new Set(estado.auditoria.map(a => a[campo]))].sort().map(v => [v, v] as Opcion);
  const formato = (texto: string) => (texto ? JSON.stringify(JSON.parse(texto), null, 2) : "Registro nuevo");
  return (
    <section className={base.surface}>
      <p className={base.notice}>Estos registros solo se pueden consultar. En el sistema real, el backend también debe impedir que se cambien o borren.</p>
      <Tabla
        filas={[...estado.auditoria].reverse()} clave={a => a.id} placeholder="Buscar por acción, registro, responsable o valor"
        buscar={a => `${a.operacion} ${a.entidad} ${a.registro} ${a.responsable} ${a.antes} ${a.despues}`}
        filtros={[
          { titulo: "Área", opciones: opciones("entidad"), cumple: (a, x) => a.entidad === x },
          { titulo: "Responsable", opciones: opciones("responsable"), cumple: (a, x) => a.responsable === x },
        ]}
        vacio="Cada cambio que hagas aparecerá aquí."
        columnas={[
          { titulo: "Fecha", celda: a => fechaHora(a.fecha) },
          { titulo: "Acción", celda: a => <><strong>{a.operacion}</strong><small>{a.responsable}</small></> },
          { titulo: "Registro", celda: a => <>{a.entidad}<small>{a.registro}</small></> },
          { titulo: "", celda: a => <Boton onClick={() => setRegistro(a)}>Ver cambio</Boton> },
        ]}
      />
      {registro && (
        <Dialogo titulo={registro.operacion} cerrar={() => setRegistro(null)}>
          <Detalles datos={[["Responsable", registro.responsable], ["Fecha", fechaHora(registro.fecha)], ["Área", registro.entidad], ["Registro", registro.registro]]} />
          <div className={s.dosColumnas}>
            <div><h3>Antes</h3><pre className={s.codigo}>{formato(registro.antes)}</pre></div>
            <div><h3>Después</h3><pre className={s.codigo}>{formato(registro.despues)}</pre></div>
          </div>
        </Dialogo>
      )}
    </section>
  );
}
