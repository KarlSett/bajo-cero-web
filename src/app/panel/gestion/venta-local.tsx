"use client";
import { useMemo, useState } from "react";
import { normalizar } from "@/lib/personal";
import { cotizar, creditoVigente } from "@/negocio/comercial";
import { disponible } from "@/negocio/inventario";
import type { Venta } from "@/negocio/tipos";
import base from "../centro.module.css";
import { CamposCobro, leerCobro } from "./cobro";
import { useNegocio } from "./contexto";
import { Foto } from "./imagen";
import { moneda } from "./textos";
import { Boton, Formulario, Lista, Numero, Texto } from "./ui";
import s from "./gestion.module.css";

/** Punto de venta: productos a la izquierda, venta y cobro a la derecha. */
export default function VentaLocal() {
  const { estado, ejecutar, avisar, puede } = useNegocio();
  const [texto, setTexto] = useState("");
  const [familia, setFamilia] = useState(0);
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [clienteId, setClienteId] = useState(0);
  const [condicion, setCondicion] = useState<Venta["condicion"]>("contado");
  const [comprobante, setComprobante] = useState("");
  const [clave, setClave] = useState(() => crypto.randomUUID());

  const visibles = estado.productos.filter(p =>
    p.estado === "activo" && (!familia || p.familias.includes(familia)) &&
    normalizar(`${p.nombre} ${p.presentacion}`).includes(normalizar(texto.trim())));
  const lineas = useMemo(
    () => Object.entries(cantidades).filter(([, cantidad]) => cantidad > 0).map(([productoId, cantidad]) => ({ productoId, cantidad })),
    [cantidades],
  );
  const { cotizacion, error } = useMemo(() => {
    if (!lineas.length) return { cotizacion: null, error: "" };
    try { return { cotizacion: cotizar(estado, lineas), error: "" }; }
    catch (e) { return { cotizacion: null, error: e instanceof Error ? e.message : "No se pudo calcular la venta." }; }
  }, [estado, lineas]);

  const cliente = estado.clientes.find(c => c.id === clienteId);
  const credito = creditoVigente(cliente);
  const aCredito = condicion === "credito" && !!credito;
  const cambiar = (id: string, cantidad: number) => setCantidades(actual => ({ ...actual, [id]: Math.max(0, cantidad) }));
  function limpiar() {
    setCantidades({});
    setClienteId(0);
    setCondicion("contado");
    setComprobante("");
    setClave(crypto.randomUUID());
  }

  if (!puede("ventas.gestionar")) return <p className={base.notice}>Tu rol puede consultar ventas, pero no registrarlas.</p>;
  return (
    <div className={s.puntoVenta}>
      <section className={base.surface} aria-label="Productos">
        <div className={s.paso}><b>1</b><h2>Elige los productos</h2></div>
        <div className={s.herramientas}>
          <input type="search" aria-label="Buscar producto" placeholder="Buscar producto" value={texto} onChange={e => setTexto(e.target.value)} />
          <select aria-label="Familia" value={familia} onChange={e => setFamilia(Number(e.target.value))}>
            <option value={0}>Todas las familias</option>
            {estado.familias.filter(f => f.estado === "activo").map(f => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
        </div>
        <div className={s.productosVenta}>
          {visibles.map(p => {
            const stock = disponible(estado, p.id);
            const cantidad = cantidades[p.id] ?? 0;
            return (
              <button key={p.id} type="button" disabled={cantidad >= stock} data-elegido={cantidad > 0 || undefined} onClick={() => cambiar(p.id, cantidad + 1)}>
                <Foto src={p.imagen} lado={84} />
                <strong>{p.nombre}</strong>
                <small>{p.presentacion}</small>
                <span>{moneda(p.precio)}<em>{stock ? `${stock} disponibles` : "Sin stock"}</em></span>
                {cantidad > 0 && <b>{cantidad}</b>}
              </button>
            );
          })}
        </div>
        {!visibles.length && <p className={base.empty}>No hay productos con esa búsqueda.</p>}
      </section>

      <aside className={`${base.surface} ${s.ticket}`} aria-label="Venta actual">
        <div className={s.paso}><b>2</b><h2>Revisa y cobra</h2></div>
        {!lineas.length && <p className={base.empty}><strong>Venta vacía</strong>Pulsa un producto para agregarlo.</p>}
        {lineas.map(linea => {
          const producto = estado.productos.find(p => p.id === linea.productoId)!;
          return (
            <div className={s.lineaTicket} key={linea.productoId}>
              <span>{producto.nombre}<small>{producto.presentacion}</small></span>
              <div>
                <Boton aria-label={`Quitar uno de ${producto.nombre}`} onClick={() => cambiar(linea.productoId, linea.cantidad - 1)}>−</Boton>
                <b>{linea.cantidad}</b>
                <Boton aria-label={`Agregar uno de ${producto.nombre}`} onClick={() => cambiar(linea.productoId, linea.cantidad + 1)}>+</Boton>
              </div>
            </div>
          );
        })}
        {error && <p className={base.error} role="alert">{error}</p>}
        {cotizacion && (
          <>
            <Totales {...cotizacion} />
            <Formulario key={`${clave}-${cotizacion.total}-${aCredito}`} boton={`Registrar venta · ${moneda(cotizacion.total)}`} guardar={async v => {
              const cobro = leerCobro(v, comprobante);
              const id = await ejecutar("ventas.registrarLocal", {
                clave, clienteId: clienteId || null, lineas, condicion: aCredito ? "credito" : "contado",
                numeroCuotas: aCredito ? v.numero("cuotas") : 1, pago: cobro.importe > 0 ? cobro : null,
                totalVisto: cotizacion.total, nombreComprobante: v.texto("nombre"), nit: v.texto("nit"),
              });
              limpiar();
              avisar(cobro.medio === "qr" && cobro.importe > 0 ? `Venta ${id} guardada. Falta confirmar el QR.` : `Venta ${id} confirmada y comprobante generado.`);
            }}>
              <Lista
                titulo="Cliente" nombre="cliente" valor={clienteId || ""} vacia="Sin identificar" required={false}
                opciones={estado.clientes.filter(c => c.estado === "activo").map(c => [c.id, c.nombre])}
                onChange={e => { setClienteId(Number(e.target.value)); setCondicion("contado"); }}
              />
              <Lista
                titulo="Forma de venta" nombre="condicion" valor={condicion} disabled={!credito}
                opciones={[["contado", "Al contado"], ["credito", "A crédito"]]}
                ayuda={credito ? `Crédito: hasta ${moneda(credito.limite)} en ${credito.plazoDias} días.` : "Elige un cliente con crédito para vender a plazos."}
                onChange={e => setCondicion(e.target.value as Venta["condicion"])}
              />
              {aCredito && <Numero titulo="Cuotas mensuales" nombre="cuotas" valor={1} min={1} max={24} ayuda="Usa 1 para un solo pago." />}
              <CamposCobro importe={aCredito ? 0 : cotizacion.total} comprobante={comprobante} cambiarComprobante={setComprobante} />
              <Texto titulo="Nombre del comprobante (opcional)" nombre="nombre" valor={cliente?.nombre} key={`n${clienteId}`} />
              <Texto titulo="NIT (opcional)" nombre="nit" valor={cliente?.nit} inputMode="numeric" key={`t${clienteId}`} />
            </Formulario>
          </>
        )}
      </aside>
    </div>
  );
}

export function Totales({ subtotal, descuento, envio, total, promociones }: Pick<Venta, "subtotal" | "descuento" | "envio" | "total" | "promociones">) {
  return (
    <dl className={s.totales}>
      <div><dt>Subtotal</dt><dd>{moneda(subtotal)}</dd></div>
      {promociones.map(p => <div key={p.promocionId} data-descuento><dt>{p.nombre}</dt><dd>−{moneda(p.descuento)}</dd></div>)}
      {!promociones.length && descuento > 0 && <div data-descuento><dt>Descuento</dt><dd>−{moneda(descuento)}</dd></div>}
      {envio > 0 && <div><dt>Envío</dt><dd>{moneda(envio)}</dd></div>}
      <div data-total><dt>Total</dt><dd>{moneda(total)}</dd></div>
    </dl>
  );
}
