"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { apiCliente, detalleCamposError } from "@/lib/cliente";
import type { Punto } from "@/negocio/tipos";
import SelectorUbicacion, { SUCRE_CENTRO } from "../ui/selector-ubicacion";
import { useCarrito } from "../tienda/carrito";
import { useCatalogo } from "../tienda/catalogo";
import { moneda } from "../tienda/datos";
import Icono from "../tienda/icono";
import styles from "../tienda/tienda.module.css";

type Direccion = {
  direccionId?: number;
  id?: number;
  alias?: string;
  direccion: string;
  referencias?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  contactoRecepcion?: string | null;
  telefonoRecepcion?: string | null;
  zonaId?: number | null;
  estado?: string;
};

type Cotizacion = {
  modalidad: string;
  subtotal: number;
  descuento: number;
  costoEnvio: number;
  total: number;
  promociones?: { promocionId: number; nombre: string }[];
  lineas?: { formatoId: number; paquetesDisponibles?: number }[];
};

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

function listaDe<T>(datos: unknown): T[] {
  if (Array.isArray(datos)) return datos as T[];
  if (datos && typeof datos === "object") {
    const obj = datos as Record<string, unknown>;
    for (const k of ["items", "value", "direcciones"]) {
      if (Array.isArray(obj[k])) return obj[k] as T[];
    }
  }
  return [];
}

export default function CheckoutReal({
  nombreCliente,
  telefonoCliente = "",
}: {
  nombreCliente: string;
  telefonoCliente?: string;
}) {
  const router = useRouter();
  const { items, cantidad, total, cambiar, vaciar } = useCarrito();
  const { productos: catalogoActivo } = useCatalogo();

  const [modalidad, setModalidad] = useState<"domicilio" | "retiro">("domicilio");
  const [direcciones, setDirecciones] = useState<Direccion[]>([]);
  const [direccionId, setDireccionId] = useState("");
  const [mostrarNuevaDir, setMostrarNuevaDir] = useState(false);
  const [alias, setAlias] = useState("Casa");
  const [dirTexto, setDirTexto] = useState("");
  const [referencias, setReferencias] = useState("");
  const [contactoRec, setContactoRec] = useState(nombreCliente);
  const [telefonoRec, setTelefonoRec] = useState(telefonoCliente);
  const [punto, setPunto] = useState<Punto>(SUCRE_CENTRO);
  const [metodoPago, setMetodoPago] = useState<"efectivo" | "qr" | "cuotas" | "credito">("efectivo");
  const [observaciones, setObservaciones] = useState("");
  const [estadoCotizacion, setEstadoCotizacion] = useState<{ clave: string; datos: Cotizacion | null }>({
    clave: "",
    datos: null,
  });
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [guardandoDir, setGuardandoDir] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [erroresCampos, setErroresCampos] = useState<string[]>([]);
  const [aviso, setAviso] = useState("");

  // Resuelve el formatoId real en Render para cada producto del carrito.
  const itemsResueltos = useMemo(() => {
    const reales = catalogoActivo.filter((p) => p.esCatalogoApi && typeof p.formatoId === "number" && p.formatoId > 0);
    return items.map((item) => {
      if (typeof item.formatoId === "number" && item.formatoId > 0) {
        return { ...item, formatoResuelto: item.formatoId };
      }
      const coincidencia = reales.find((r) => normalizar(r.nombre) === normalizar(item.nombre));
      return { ...item, formatoResuelto: coincidencia?.formatoId ?? null };
    });
  }, [items, catalogoActivo]);

  const itemsSinFormato = useMemo(
    () => itemsResueltos.filter((i) => !i.formatoResuelto),
    [itemsResueltos],
  );
  const lineasValidas = useMemo(
    () =>
      itemsResueltos
        .filter((i): i is typeof i & { formatoResuelto: number } => typeof i.formatoResuelto === "number" && i.formatoResuelto > 0)
        .map((i) => ({ formatoId: i.formatoResuelto, cantidadPaquetes: i.cantidad })),
    [itemsResueltos],
  );

  // Cargar direcciones activas del cliente
  useEffect(() => {
    let activo = true;
    apiCliente<unknown>("clientes/yo/direcciones")
      .then((res) => {
        if (!activo) return;
        const dirs = listaDe<Direccion>(res).filter((d) => d.estado !== "inactiva");
        setDirecciones(dirs);
        const primera = dirs[0]?.direccionId ?? dirs[0]?.id;
        if (primera) setDireccionId(String(primera));
      })
      .catch(() => {})
      .finally(() => {
        if (activo) setCargandoDatos(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  // Cotización en vivo con POST /api/pedidos/cotizar
  const puedeCotizar =
    lineasValidas.length > 0 && itemsSinFormato.length === 0 && (modalidad === "retiro" || Boolean(direccionId));
  const claveCotizar = puedeCotizar ? `${modalidad}|${direccionId}|${JSON.stringify(lineasValidas)}` : "";
  const cotizacion = claveCotizar && estadoCotizacion.clave === claveCotizar ? estadoCotizacion.datos : null;
  const cotizando = Boolean(claveCotizar && estadoCotizacion.clave !== claveCotizar);

  useEffect(() => {
    if (!claveCotizar) return;
    let activo = true;
    apiCliente<Cotizacion>("pedidos/cotizar", {
      method: "POST",
      body: JSON.stringify({
        modalidad,
        direccionId: modalidad === "domicilio" ? Number(direccionId) : null,
        lineas: lineasValidas,
      }),
    })
      .then((res) => {
        if (activo) setEstadoCotizacion({ clave: claveCotizar, datos: res });
      })
      .catch(() => {
        if (activo) setEstadoCotizacion({ clave: claveCotizar, datos: null });
      });
    return () => {
      activo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveCotizar]);

  if (!items.length) {
    return (
      <div className={styles.sinResultados}>
        <Icono nombre="carrito" />
        <h2>Tu carrito está vacío.</h2>
        <p>Explora el catálogo y agrega tus productos antes de confirmar tu pedido.</p>
        <Link href="/catalogo" className={styles.botonPrincipal}>
          Explorar catálogo <Icono nombre="flecha" />
        </Link>
      </div>
    );
  }

  const subtotalMostrar = cotizacion ? cotizacion.subtotal : total;
  const descuentoMostrar = cotizacion ? cotizacion.descuento : 0;
  const envioMostrar = cotizacion ? cotizacion.costoEnvio : modalidad === "retiro" ? 0 : null;
  const totalMostrar = cotizacion ? cotizacion.total : total;

  async function guardarDireccion(e: FormEvent) {
    e.preventDefault();
    if (!dirTexto.trim() || !contactoRec.trim() || !telefonoRec.trim()) {
      setError("Completa la dirección, la persona de contacto y el teléfono de recepción.");
      return;
    }
    setGuardandoDir(true);
    setError("");
    setErroresCampos([]);
    setAviso("");
    try {
      const creada = await apiCliente<Direccion>("clientes/yo/direcciones", {
        method: "POST",
        body: JSON.stringify({
          alias: alias.trim() || "Casa",
          direccion: dirTexto.trim(),
          referencias: referencias.trim() || null,
          contactoRecepcion: contactoRec.trim(),
          telefonoRecepcion: telefonoRec.trim(),
          latitud: punto.lat,
          longitud: punto.lng,
        }),
      });
      const recarga = await apiCliente<unknown>("clientes/yo/direcciones").catch(() => [creada]);
      const dirs = listaDe<Direccion>(recarga).filter((d) => d.estado !== "inactiva");
      setDirecciones(dirs.length ? dirs : [...direcciones, creada]);
      const nuevoId = creada.direccionId ?? creada.id ?? dirs.at(-1)?.direccionId ?? dirs.at(-1)?.id;
      if (nuevoId) setDireccionId(String(nuevoId));
      setDirTexto("");
      setReferencias("");
      setMostrarNuevaDir(false);
      setAviso("Dirección guardada en tu cuenta.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la dirección.");
      setErroresCampos(detalleCamposError(err));
    } finally {
      setGuardandoDir(false);
    }
  }

  async function confirmarPedido(e: FormEvent) {
    e.preventDefault();
    setError("");
    setErroresCampos([]);
    setAviso("");

    if (itemsSinFormato.length > 0 || !lineasValidas.length) {
      setError("Tienes productos que aún no están cargados en el inventario en línea. Quítalos y agrega productos disponibles desde el catálogo.");
      return;
    }
    if (modalidad === "domicilio" && !direccionId) {
      setError("Selecciona o agrega una dirección de entrega, o cambia a retiro en local.");
      return;
    }

    setEnviando(true);
    try {
      // Paso 1: Crear borrador del pedido según contrato POST /api/pedidos
      const borrador = await apiCliente<{ pedidoClienteId?: number; pedidoId?: number; id?: number }>("pedidos", {
        method: "POST",
        body: JSON.stringify({
          modalidad,
          direccionId: modalidad === "domicilio" ? Number(direccionId) : null,
          metodoPago,
          lineas: lineasValidas,
          observaciones: observaciones.trim() || null,
        }),
      });
      const pedidoId = Number(borrador.pedidoClienteId ?? borrador.pedidoId ?? borrador.id ?? 0);
      if (!pedidoId) {
        throw new Error("El servidor no devolvió el número de pedido.");
      }

      // Paso 2: Confirmar pedido para reservar stock FEFO y generar la venta
      const promocionIds = cotizacion?.promociones?.map((p) => p.promocionId) ?? [];
      await apiCliente(`pedidos/${pedidoId}/confirmar`, {
        method: "POST",
        body: JSON.stringify(promocionIds.length ? { promocionIds } : {}),
      });

      vaciar();
      router.push(metodoPago === "qr" ? `/pedidos/${pedidoId}?pagar=qr` : `/pedidos/${pedidoId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el pedido en el servidor.");
      setErroresCampos(detalleCamposError(err));
      setEnviando(false);
    }
  }

  return (
    <>
      {error && (
        <div className={`${styles.mensaje} ${styles.error}`} role="alert" style={{ marginBottom: 20 }}>
          <strong>{error}</strong>
          {erroresCampos.length > 0 && (
            <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
              {erroresCampos.map((linea, i) => (
                <li key={i}>{linea}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {aviso && (
        <p className={styles.mensaje} role="status" style={{ marginBottom: 20 }}>
          {aviso}
        </p>
      )}
      {itemsSinFormato.length > 0 && (
        <div className={`${styles.mensaje} ${styles.error}`} role="status" style={{ marginBottom: 20 }}>
          <p style={{ margin: "0 0 10px" }}>
            {itemsSinFormato.length === 1
              ? `«${itemsSinFormato[0].nombre}» es del catálogo referencial y aún no tiene formato activo en el servidor en línea.`
              : `${itemsSinFormato.length} productos de tu carrito son del catálogo referencial y aún no tienen formato activo en el servidor en línea.`}
            {" "}Para confirmar un pedido real, elige productos cargados en el <Link href="/catalogo">Catálogo en línea</Link>.
          </p>
          <button
            type="button"
            className={styles.botonSecundario}
            onClick={() => itemsSinFormato.forEach((p) => cambiar(p.id, 0))}
          >
            Quitar productos sin formato en línea
          </button>
        </div>
      )}

      <div className={styles.carritoGrid}>
        <section aria-label="Detalle del pedido">
          {itemsResueltos.map((p) => (
            <article className={styles.lineaCarrito} key={p.id}>
              <div className={styles.lineaArte}>
                <Image
                  src={p.imagen}
                  alt={p.nombre}
                  fill
                  unoptimized={p.imagen.startsWith("data:") || p.imagen.startsWith("http")}
                  sizes="75px"
                />
              </div>
              <div>
                <h2>{p.nombre}</h2>
                <p>
                  {p.presentacion} · {moneda(p.precio)} c/u
                  {!p.formatoResuelto && (
                    <>
                      <br />
                      <strong style={{ color: "var(--error-texto, #c0392b)" }}>
                        Solo referencia (sin formato en inventario en línea)
                      </strong>
                    </>
                  )}
                </p>
                <div className={styles.cantidad}>
                  <button
                    type="button"
                    aria-label={`Restar ${p.nombre}`}
                    onClick={() => cambiar(p.id, p.cantidad - 1)}
                  >
                    −
                  </button>
                  <span>{p.cantidad}</span>
                  <button
                    type="button"
                    aria-label={`Sumar ${p.nombre}`}
                    onClick={() => cambiar(p.id, p.cantidad + 1)}
                  >
                    +
                  </button>
                </div>
              </div>
              <div className={styles.lineaPrecio}>
                {moneda(p.precio * p.cantidad)}
                <button type="button" className={styles.quitar} onClick={() => cambiar(p.id, 0)}>
                  Quitar
                </button>
              </div>
            </article>
          ))}

          <div className={styles.resumen} style={{ marginTop: 28 }}>
            <h2>Entrega y pago</h2>
            <form onSubmit={confirmarPedido} style={{ display: "grid", gap: 16 }}>
              <label style={{ display: "grid", gap: 6 }}>
                <span>Modalidad de entrega</span>
                <select
                  value={modalidad}
                  onChange={(e) => setModalidad(e.target.value as "domicilio" | "retiro")}
                >
                  <option value="domicilio">Entrega a domicilio</option>
                  <option value="retiro">Retiro en local (sin costo de envío)</option>
                </select>
              </label>

              {modalidad === "domicilio" && (
                <div style={{ display: "grid", gap: 10 }}>
                  <label style={{ display: "grid", gap: 6 }}>
                    <span>Dirección de entrega</span>
                    {cargandoDatos ? (
                      <small>Consultando direcciones guardadas…</small>
                    ) : direcciones.length > 0 ? (
                      <select value={direccionId} onChange={(e) => setDireccionId(e.target.value)}>
                        {direcciones.map((d) => {
                          const id = d.direccionId ?? d.id ?? 0;
                          return (
                            <option key={id} value={String(id)}>
                              {d.alias ? `${d.alias} — ` : ""}
                              {d.direccion}
                            </option>
                          );
                        })}
                      </select>
                    ) : (
                      <small>Aún no tienes direcciones registradas. Agrega una abajo o elige retiro en local.</small>
                    )}
                  </label>
                  {(() => {
                    const elegida = direcciones.find((d) => String(d.direccionId ?? d.id ?? "") === direccionId);
                    if (!elegida) return null;
                    const tieneCoords = typeof elegida.latitud === "number" && typeof elegida.longitud === "number";
                    return (
                      <div
                        style={{
                          padding: "10px 12px",
                          borderRadius: 10,
                          border: "1px solid var(--tienda-borde, #dce7ed)",
                          fontSize: 13,
                          display: "grid",
                          gap: 4,
                        }}
                      >
                        <strong>{elegida.alias || "Dirección seleccionada"}</strong>
                        <span>{elegida.direccion}</span>
                        {elegida.referencias && <small>Referencias: {elegida.referencias}</small>}
                        {(elegida.contactoRecepcion || elegida.telefonoRecepcion) && (
                          <small>
                            Recibe: {[elegida.contactoRecepcion, elegida.telefonoRecepcion].filter(Boolean).join(" · ")}
                          </small>
                        )}
                        {tieneCoords && (
                          <small>
                            GPS: {elegida.latitud!.toFixed(5)}, {elegida.longitud!.toFixed(5)}{" "}
                            <a
                              href={`https://www.google.com/maps?q=${elegida.latitud},${elegida.longitud}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Ver en Google Maps ↗
                            </a>
                          </small>
                        )}
                      </div>
                    );
                  })()}
                  <div>
                    <button
                      type="button"
                      className={styles.botonSecundario}
                      onClick={() => setMostrarNuevaDir((v) => !v)}
                    >
                      {mostrarNuevaDir ? "Ocultar formulario de dirección" : "+ Agregar dirección"}
                    </button>
                  </div>
                </div>
              )}

              <label style={{ display: "grid", gap: 6 }}>
                <span>Método de pago</span>
                <select
                  value={metodoPago}
                  onChange={(e) => setMetodoPago(e.target.value as "efectivo" | "qr" | "cuotas" | "credito")}
                >
                  <option value="efectivo">Efectivo al recibir / retirar</option>
                  <option value="qr">Pago por QR</option>
                  <option value="credito">Crédito empresarial</option>
                  <option value="cuotas">Plan de cuotas (con crédito activo)</option>
                </select>
              </label>

              <label style={{ display: "grid", gap: 6 }}>
                <span>Observaciones (opcional)</span>
                <input
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  maxLength={300}
                  placeholder="Sabores, referencias o horario preferido"
                />
              </label>

              <button
                type="submit"
                className={styles.botonPrincipal}
                disabled={enviando || itemsSinFormato.length > 0 || (modalidad === "domicilio" && !direccionId)}
              >
                {enviando ? "Confirmando pedido…" : `Confirmar pedido · ${moneda(totalMostrar)}`}
                <Icono nombre="flecha" />
              </button>
            </form>

            {mostrarNuevaDir && (
              <form
                onSubmit={guardarDireccion}
                style={{
                  display: "grid",
                  gap: 12,
                  marginTop: 22,
                  paddingTop: 20,
                  borderTop: "1px solid var(--tienda-borde, #dce7ed)",
                }}
              >
                <h3 style={{ margin: 0, fontSize: 16 }}>Nueva dirección</h3>
                <input
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="Alias (Casa, Oficina, Tienda…)"
                  required
                />
                <input
                  value={dirTexto}
                  onChange={(e) => setDirTexto(e.target.value)}
                  placeholder="Calle, número y zona"
                  required
                />
                <input
                  value={referencias}
                  onChange={(e) => setReferencias(e.target.value)}
                  placeholder="Referencias (opcional)"
                />
                <input
                  value={contactoRec}
                  onChange={(e) => setContactoRec(e.target.value)}
                  placeholder="Persona que recibe"
                  required
                />
                <input
                  value={telefonoRec}
                  onChange={(e) => setTelefonoRec(e.target.value)}
                  type="tel"
                  placeholder="Teléfono de quien recibe (ej. 71234567)"
                  required
                />
                <SelectorUbicacion punto={punto} cambiar={setPunto} />
                <button type="submit" className={styles.botonSecundario} disabled={guardandoDir}>
                  {guardandoDir ? "Guardando…" : "Guardar dirección"}
                </button>
              </form>
            )}
          </div>
        </section>

        <aside className={styles.resumen}>
          <h2>Resumen de compra</h2>
          <div className={styles.resumenFila}>
            <span>Productos</span>
            <span>{cantidad}</span>
          </div>
          <div className={styles.resumenFila}>
            <span>Subtotal</span>
            <span>{moneda(subtotalMostrar)}</span>
          </div>
          {descuentoMostrar > 0 && (
            <div className={styles.resumenFila}>
              <span>Descuento{cotizacion?.promociones?.[0] ? ` (${cotizacion.promociones[0].nombre})` : ""}</span>
              <strong>− {moneda(descuentoMostrar)}</strong>
            </div>
          )}
          <div className={styles.resumenFila}>
            <span>Envío</span>
            <span>
              {cotizando
                ? "Calculando…"
                : envioMostrar === null
                  ? "Por confirmar según zona"
                  : envioMostrar === 0
                    ? "Sin costo"
                    : moneda(envioMostrar)}
            </span>
          </div>
          <div className={`${styles.resumenFila} ${styles.total}`}>
            <span>Total</span>
            <strong>{moneda(totalMostrar)}</strong>
          </div>
          <p>
            Tu pedido se cotiza y confirma directamente en el servidor de Bajo Cero con tu cuenta ({nombreCliente}).
          </p>
          <Link href="/catalogo" className={styles.volver}>
            ← Seguir explorando
          </Link>
        </aside>
      </div>
    </>
  );
}
