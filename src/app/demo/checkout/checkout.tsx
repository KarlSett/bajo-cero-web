"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { mensajeError } from "@/lib/personal";
import { cobertura, cotizar, creditoVigente } from "@/negocio/comercial";
import type { Cliente, Estado, Pedido, Venta } from "@/negocio/tipos";
import { hoy } from "@/negocio/util";
import { useNegocio } from "../../panel/gestion/contexto";
import EditarDireccion from "../../panel/gestion/direccion";
import { SubirImagen } from "../../panel/gestion/imagen";
import { fecha, moneda } from "../../panel/gestion/textos";
import { Boton } from "../../panel/gestion/ui";
import { Totales } from "../../panel/gestion/venta-local";
import base from "../../panel/centro.module.css";
import { useCarrito } from "../../tienda/carrito";
import ZonaCliente from "../zona-cliente";
import s from "../cliente.module.css";

/** Devuelve el total o el motivo por el que no se puede pedir. */
function calcular(...datos: Parameters<typeof cotizar>) {
  try { return { cotizacion: cotizar(...datos), problema: "" }; }
  catch (e) { return { cotizacion: null, problema: mensajeError(e) }; }
}

const pasos = ["Entrega", "Pago", "Confirmar"];
type FormaPago = "entrega" | "qr" | "credito";

export default function Checkout() {
  return (
    <ZonaCliente titulo="Haz tu pedido" detalle="Tres pasos y listo. Revisa todo antes de confirmar.">
      {(cliente, estado) => <Pasos key={cliente.id} cliente={cliente} estado={estado} />}
    </ZonaCliente>
  );
}

function Pasos({ cliente, estado }: { cliente: Cliente; estado: Estado }) {
  const { ejecutar } = useNegocio();
  const router = useRouter();
  const { items, vaciar } = useCarrito();
  const direcciones = cliente.direcciones.filter(d => d.estado === "activo");
  const credito = creditoVigente(cliente);

  const [paso, setPaso] = useState(0);
  const [modalidad, setModalidad] = useState<Pedido["modalidad"]>("domicilio");
  const [direccionId, setDireccionId] = useState(direcciones[0]?.id ?? 0);
  const [nuevaDireccion, setNuevaDireccion] = useState(false);
  const [fechaEntrega, setFechaEntrega] = useState(hoy());
  const [observaciones, setObservaciones] = useState("");
  const [pago, setPago] = useState<FormaPago>("entrega");
  const [comprobante, setComprobante] = useState("");
  const [nombre, setNombre] = useState(cliente.nombre);
  const [nit, setNit] = useState(cliente.nit);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  // Si se pulsa dos veces, esta clave evita crear dos pedidos.
  const [clave] = useState(() => crypto.randomUUID());
  const contenido = useRef<HTMLElement>(null);

  const lineas = items.map(i => ({ productoId: i.id, cantidad: i.cantidad }));
  const direccion = modalidad === "domicilio" ? direcciones.find(d => d.id === direccionId) ?? null : null;
  const calculo = calcular(estado, lineas, direccion);

  function irA(destino: number) {
    setError("");
    setPaso(destino);
    contenido.current?.focus({ preventScroll: true });
    contenido.current?.scrollIntoView({ block: "center" });
  }
  function continuar() {
    if (paso === 0) {
      if (modalidad === "domicilio" && !direccion) return setError("Elige o agrega una dirección.");
      if (calculo.problema) return setError(calculo.problema);
      if (!fechaEntrega || fechaEntrega < hoy()) return setError("Elige una fecha de hoy en adelante.");
    }
    if (paso === 1) {
      if (pago === "qr" && !comprobante) return setError("Sube la imagen del comprobante QR.");
      if (nit && !/^\d{5,15}$/.test(nit)) return setError("El NIT debe tener entre 5 y 15 números.");
    }
    irA(paso + 1);
  }
  async function confirmar() {
    if (enviando || !calculo.cotizacion) return;
    setEnviando(true);
    setError("");
    try {
      const condicion: Venta["condicion"] = pago === "credito" ? "credito" : "contado";
      const id = await ejecutar("pedidos.crear", {
        clave, clienteId: cliente.id, lineas, modalidad, direccionId: direccion?.id ?? null, fechaEntrega, condicion,
        comprobante: pago === "qr" ? comprobante : "", totalVisto: calculo.cotizacion.total,
        nombreComprobante: nombre, nit, observaciones,
      });
      router.replace(`/demo/pedidos/${id}?nuevo=1`);
      vaciar();
    } catch (e) {
      setError(mensajeError(e));
      setEnviando(false);
    }
  }

  if (!items.length) {
    return (
      <section className={s.vacio}>
        <h2>{enviando ? "Abriendo tu pedido…" : "Tu carrito está vacío"}</h2>
        {!enviando && <><p>Agrega algo rico y fresco para empezar.</p><Link className={s.boton} href="/catalogo">Ver productos</Link></>}
      </section>
    );
  }
  return (
    <div className={s.checkout}>
      <ol className={s.progreso} style={{ "--avance": paso / (pasos.length - 1) } as React.CSSProperties}>
        {pasos.map((texto, i) => (
          <li key={texto} data-listo={i < paso || undefined} aria-current={i === paso ? "step" : undefined}>
            <button type="button" disabled={i >= paso || enviando} onClick={() => irA(i)}><b>{i < paso ? "✓" : i + 1}</b>{texto}</button>
          </li>
        ))}
      </ol>

      <section className={s.paso} key={paso} ref={contenido} tabIndex={-1} aria-label={`Paso ${paso + 1}: ${pasos[paso]}`}>
        {paso === 0 && (
          <>
            <h2>¿Cómo quieres recibirlo?</h2>
            <Opciones nombre="modalidad" valor={modalidad} cambiar={setModalidad} opciones={[
              ["domicilio", "Entrega a domicilio", "El envío depende de tu zona."],
              ["retiro", "Retiro en el local", "Sin costo de envío."],
            ]} />
            {modalidad === "domicilio" && (
              <>
                <h3>¿A dónde lo llevamos?</h3>
                <Opciones nombre="direccion" valor={String(direccionId)} cambiar={valor => setDireccionId(Number(valor))} opciones={direcciones.map(d => {
                  const zona = cobertura(estado, d);
                  return [String(d.id), d.alias, `${d.direccion} · ${zona ? `Envío ${moneda(zona.tarifa.costo)}` : "Fuera de la zona de entrega"}`] as const;
                })} />
                <Boton onClick={() => setNuevaDireccion(true)}>+ Agregar otra dirección</Boton>
              </>
            )}
            <div className={`${base.form} ${s.campos}`}>
              <label>{modalidad === "domicilio" ? "Fecha de entrega" : "Fecha de retiro"}<input type="date" min={hoy()} value={fechaEntrega} onChange={e => setFechaEntrega(e.target.value)} /></label>
              <label>Observaciones (opcional)<input maxLength={300} value={observaciones} onChange={e => setObservaciones(e.target.value)} placeholder="Color, sabor u otra indicación" /></label>
            </div>
          </>
        )}
        {paso === 1 && (
          <>
            <h2>¿Cómo quieres pagar?</h2>
            <Opciones<FormaPago> nombre="pago" valor={pago} cambiar={setPago} opciones={[
              ["entrega", modalidad === "domicilio" ? "Pagar al recibir" : "Pagar al retirar", "El pago se registra al entregarte el pedido."],
              ["qr", "Pago QR", "Sube el comprobante y el equipo lo revisará."],
              ...(credito ? [["credito", "Usar mi crédito", `Hasta ${moneda(credito.limite)}, con ${credito.plazoDias} días para pagar.`] as const] : []),
            ]} />
            {pago === "qr" && (
              <div className={base.form}>
                <p className={s.nota}>Esta versión no procesa pagos. Sube una imagen del comprobante.</p>
                <SubirImagen titulo="Comprobante QR" valor={comprobante} cambiar={setComprobante} />
              </div>
            )}
            <h3>Datos para el comprobante</h3>
            <div className={`${base.form} ${s.campos}`}>
              <label>Nombre o razón social<input maxLength={150} value={nombre} onChange={e => setNombre(e.target.value)} /></label>
              <label>NIT (opcional)<input inputMode="numeric" maxLength={15} value={nit} onChange={e => setNit(e.target.value.trim())} /></label>
            </div>
          </>
        )}
        {paso === 2 && (
          <>
            <h2>Revisa tu pedido</h2>
            <dl className={s.revision}>
              <div><dt>{modalidad === "domicilio" ? "Entrega" : "Retiro"}</dt><dd>{direccion ? <>{direccion.direccion}<small>{direccion.referencias} · Recibe {direccion.contacto}, {direccion.telefono}</small></> : "En el local"}</dd><button type="button" onClick={() => irA(0)}>Cambiar</button></div>
              <div><dt>Fecha</dt><dd>{fecha(fechaEntrega)}</dd><button type="button" onClick={() => irA(0)}>Cambiar</button></div>
              <div><dt>Pago</dt><dd>{{ entrega: modalidad === "domicilio" ? "Al recibir" : "Al retirar", qr: "QR, pendiente de revisión", credito: "Con mi crédito" }[pago]}</dd><button type="button" onClick={() => irA(1)}>Cambiar</button></div>
              <div><dt>Comprobante</dt><dd>{nombre || cliente.nombre}<small>{nit ? `NIT ${nit}` : "Sin NIT"}</small></dd><button type="button" onClick={() => irA(1)}>Cambiar</button></div>
            </dl>
            <p className={s.nota}>Al confirmar, reservaremos tus productos. <strong>Esta versión no envía pedidos a la empresa ni cobra dinero.</strong></p>
          </>
        )}
        {(error || (paso > 0 && calculo.problema)) && <p className={base.error} role="alert">{error || calculo.problema}</p>}
        <footer>
          {paso > 0 ? <Boton disabled={enviando} onClick={() => irA(paso - 1)}>← Volver</Boton> : <Link href="/carrito">← Volver al carrito</Link>}
          {paso < 2
            ? <button type="button" className={s.boton} onClick={continuar}>Continuar →</button>
            : <button type="button" className={s.boton} disabled={enviando || !calculo.cotizacion} onClick={confirmar}>{enviando ? "Confirmando…" : `Confirmar pedido · ${moneda(calculo.cotizacion?.total ?? 0)}`}</button>}
        </footer>
      </section>

      <aside className={s.resumen} aria-label="Resumen del pedido">
        <h2>Tu pedido</h2>
        <ul>
          {items.map(i => (
            <li key={i.id}>
              <span><Image src={i.imagen} alt="" fill sizes="72px" quality={90} unoptimized={i.imagen.startsWith("data:")} /></span>
              <div><strong>{i.nombre}</strong><small>{i.presentacion}</small><small>{i.cantidad} × {moneda(i.precio)}</small></div>
              <b>{moneda(i.precio * i.cantidad)}</b>
            </li>
          ))}
        </ul>
        {calculo.cotizacion
          ? <Totales {...calculo.cotizacion} />
          : <p className={base.error}>{calculo.problema}</p>}
      </aside>

      {nuevaDireccion && (
        <EditarDireccion direccion={null} estado={estado} cerrar={() => setNuevaDireccion(false)} guardar={async datos => {
          setDireccionId(await ejecutar("direcciones.guardarPropia", { ...datos, clienteId: cliente.id }));
        }} />
      )}
    </div>
  );
}

function Opciones<T extends string>({ nombre, valor, cambiar, opciones }: {
  nombre: string; valor: T; cambiar: (valor: T) => void; opciones: readonly (readonly [valor: T, titulo: string, detalle: string])[];
}) {
  return (
    <div className={s.opciones} role="radiogroup" aria-label={nombre}>
      {opciones.map(([id, titulo, detalle]) => (
        <label key={id}>
          <input type="radio" name={nombre} checked={valor === id} onChange={() => cambiar(id)} />
          <span><strong>{titulo}</strong><small>{detalle}</small></span>
        </label>
      ))}
    </div>
  );
}
