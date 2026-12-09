"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiCliente } from "@/lib/cliente";
import { useCarrito } from "../tienda/carrito";
import { moneda } from "../tienda/datos";
import Icono from "../tienda/icono";
import styles from "../tienda/tienda.module.css";

type Direccion = {
  direccionId?: number;
  id?: number;
  alias?: string;
  direccion: string;
  referencias?: string | null;
  contactoRecepcion?: string | null;
  telefonoRecepcion?: string | null;
  zonaId?: number | null;
};

type Zona = {
  zonaId?: number;
  id?: number;
  nombre: string;
  costoEnvio?: number;
  tarifaActual?: { costo?: number } | number;
};

function listaDe<T>(datos: unknown): T[] {
  if (Array.isArray(datos)) return datos as T[];
  if (datos && typeof datos === "object") {
    const obj = datos as Record<string, unknown>;
    for (const k of ["items", "value", "direcciones", "zonas"]) {
      if (Array.isArray(obj[k])) return obj[k] as T[];
    }
  }
  return [];
}

function costoDeZona(zona?: Zona): number | null {
  if (!zona) return null;
  if (typeof zona.costoEnvio === "number") return zona.costoEnvio;
  if (typeof zona.tarifaActual === "number") return zona.tarifaActual;
  if (zona.tarifaActual && typeof zona.tarifaActual.costo === "number") return zona.tarifaActual.costo;
  return null;
}

export default function CheckoutReal({ nombreCliente }: { nombreCliente: string }) {
  const router = useRouter();
  const { items, cantidad, total, cambiar, vaciar } = useCarrito();
  const [modalidad, setModalidad] = useState<"domicilio" | "retiro">("domicilio");
  const [direcciones, setDirecciones] = useState<Direccion[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [direccionId, setDireccionId] = useState("");
  const [mostrarNuevaDir, setMostrarNuevaDir] = useState(false);
  const [alias, setAlias] = useState("Casa");
  const [dirTexto, setDirTexto] = useState("");
  const [referencias, setReferencias] = useState("");
  const [telefonoRec, setTelefonoRec] = useState("");
  const [tipoPago, setTipoPago] = useState<"contado" | "credito">("contado");
  const [medioPago, setMedioPago] = useState<"efectivo" | "qr">("efectivo");
  const [observaciones, setObservaciones] = useState("");
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [guardandoDir, setGuardandoDir] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    let activo = true;
    Promise.allSettled([
      apiCliente<unknown>("clientes/yo/direcciones"),
      apiCliente<unknown>("logistica/zonas"),
    ]).then(([resDirs, resZonas]) => {
      if (!activo) return;
      if (resDirs.status === "fulfilled") {
        const dirs = listaDe<Direccion>(resDirs.value);
        setDirecciones(dirs);
        const primera = dirs[0]?.direccionId ?? dirs[0]?.id;
        if (primera) setDireccionId(String(primera));
      }
      if (resZonas.status === "fulfilled") {
        setZonas(listaDe<Zona>(resZonas.value));
      }
      setCargandoDatos(false);
    });
    return () => {
      activo = false;
    };
  }, []);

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

  const direccionActiva = direcciones.find((d) => String(d.direccionId ?? d.id ?? "") === direccionId);
  const zonaActiva = direccionActiva?.zonaId
    ? zonas.find((z) => (z.zonaId ?? z.id) === direccionActiva.zonaId)
    : undefined;
  const costoEnvio = modalidad === "retiro" ? 0 : costoDeZona(zonaActiva);
  const totalEstimado = total + (costoEnvio ?? 0);

  async function guardarDireccion(e: FormEvent) {
    e.preventDefault();
    if (!dirTexto.trim()) return;
    setGuardandoDir(true);
    setError("");
    setAviso("");
    try {
      const creada = await apiCliente<Direccion>("clientes/yo/direcciones", {
        method: "POST",
        body: JSON.stringify({
          alias: alias.trim() || "Principal",
          direccion: dirTexto.trim(),
          referencias: referencias.trim() || null,
          contactoRecepcion: nombreCliente,
          telefonoRecepcion: telefonoRec.trim() || null,
          latitud: -19.0332,
          longitud: -65.2627,
          estado: "activa",
        }),
      });
      const recarga = await apiCliente<unknown>("clientes/yo/direcciones").catch(() => [creada]);
      const dirs = listaDe<Direccion>(recarga);
      setDirecciones(dirs.length ? dirs : [...direcciones, creada]);
      const nuevoId = creada.direccionId ?? creada.id ?? dirs.at(-1)?.direccionId ?? dirs.at(-1)?.id;
      if (nuevoId) setDireccionId(String(nuevoId));
      setDirTexto("");
      setReferencias("");
      setMostrarNuevaDir(false);
      setAviso("Dirección guardada en tu cuenta.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la dirección.");
    } finally {
      setGuardandoDir(false);
    }
  }

  async function confirmarPedido(e: FormEvent) {
    e.preventDefault();
    if (modalidad === "domicilio" && direcciones.length > 0 && !direccionId) {
      setError("Selecciona una dirección de entrega o elige retiro en local.");
      return;
    }
    setEnviando(true);
    setError("");
    setAviso("");
    try {
      const creado = await apiCliente<Record<string, unknown>>("pedidos", {
        method: "POST",
        body: JSON.stringify({
          modalidad,
          direccionId: modalidad === "domicilio" && direccionId ? Number(direccionId) : null,
          tipo: tipoPago,
          medioPago: tipoPago === "credito" ? "credito" : medioPago,
          observaciones: observaciones.trim() || null,
          lineas: items.map((p) => ({
            formatoId: p.formatoId ?? null,
            productoId: p.productoApiId ?? null,
            codigo: p.id,
            cantidad: p.cantidad,
            cantidadPaquetes: p.cantidad,
          })),
        }),
      });
      const pedidoId = Number(creado.pedidoClienteId ?? creado.pedidoId ?? creado.id ?? 0);
      vaciar();
      if (pedidoId > 0) {
        router.push(`/pedidos/${pedidoId}`);
      } else {
        router.push("/pedidos");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el pedido en el servidor.");
      setEnviando(false);
    }
  }

  return (
    <>
      {error && (
        <p className={`${styles.mensaje} ${styles.error}`} role="alert" style={{ marginBottom: 20 }}>
          {error}
        </p>
      )}
      {aviso && (
        <p className={styles.mensaje} role="status" style={{ marginBottom: 20 }}>
          {aviso}
        </p>
      )}

      <div className={styles.carritoGrid}>
        <section aria-label="Detalle del pedido">
          {items.map((p) => (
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
                      <small>Aún no tienes direcciones registradas en tu cuenta.</small>
                    )}
                  </label>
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

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                <label style={{ display: "grid", gap: 6 }}>
                  <span>Condición</span>
                  <select
                    value={tipoPago}
                    onChange={(e) => setTipoPago(e.target.value as "contado" | "credito")}
                  >
                    <option value="contado">Contado</option>
                    <option value="credito">Crédito empresarial</option>
                  </select>
                </label>

                {tipoPago === "contado" && (
                  <label style={{ display: "grid", gap: 6 }}>
                    <span>Medio de pago</span>
                    <select
                      value={medioPago}
                      onChange={(e) => setMedioPago(e.target.value as "efectivo" | "qr")}
                    >
                      <option value="efectivo">Efectivo al recibir / retirar</option>
                      <option value="qr">Pago por QR</option>
                    </select>
                  </label>
                )}
              </div>

              <label style={{ display: "grid", gap: 6 }}>
                <span>Observaciones (opcional)</span>
                <input
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  maxLength={300}
                  placeholder="Sabores, referencias o horario preferido"
                />
              </label>

              <button type="submit" className={styles.botonPrincipal} disabled={enviando}>
                {enviando ? "Confirmando pedido…" : `Confirmar pedido · ${moneda(totalEstimado)}`}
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
                  value={telefonoRec}
                  onChange={(e) => setTelefonoRec(e.target.value)}
                  placeholder="Teléfono de quien recibe (opcional)"
                />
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
            <span>{moneda(total)}</span>
          </div>
          <div className={styles.resumenFila}>
            <span>Envío</span>
            <span>{costoEnvio === null ? "Por confirmar según zona" : costoEnvio === 0 ? "Sin costo" : moneda(costoEnvio)}</span>
          </div>
          <div className={`${styles.resumenFila} ${styles.total}`}>
            <span>Total estimado</span>
            <strong>{moneda(totalEstimado)}</strong>
          </div>
          <p>
            Tu pedido se envía directamente al servidor de Bajo Cero con tu cuenta ({nombreCliente}). Las promociones y
            existencias finales se validan al confirmar.
          </p>
          <Link href="/catalogo" className={styles.volver}>
            ← Seguir explorando
          </Link>
        </aside>
      </div>
    </>
  );
}
