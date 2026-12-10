"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiCliente, detalleCamposError } from "@/lib/cliente";
import type { Punto } from "@/negocio/tipos";
import SelectorUbicacion, { SUCRE_CENTRO } from "../ui/selector-ubicacion";
import { moneda } from "../tienda/datos";
import styles from "../tienda/tienda.module.css";

type Direccion = {
  direccionId?: number;
  id?: number;
  alias?: string;
  direccion: string;
  referencias?: string | null;
  latitud?: number;
  longitud?: number;
  contactoRecepcion?: string | null;
  telefonoRecepcion?: string | null;
  zonaId?: number | null;
  estado?: string;
};

type Saldos = {
  tieneCreditoVigente?: boolean;
  limiteCredito?: number;
  deudaTotal?: number;
  deudaVentasConfirmadas?: number;
  pendientePedidosNoEntregados?: number;
};

type Notificacion = {
  notificacionId: number;
  pedidoClienteId?: number | null;
  tipo?: string;
  mensaje: string;
  fechaHora?: string;
  leida?: boolean;
};

type Props = {
  razonSocial: string;
  telefono: string;
};

function listaDe<T>(datos: unknown): T[] {
  if (Array.isArray(datos)) return datos as T[];
  if (datos && typeof datos === "object") {
    const obj = datos as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as T[];
    if (Array.isArray(obj.direcciones)) return obj.direcciones as T[];
  }
  return [];
}

export default function PerfilCliente({ razonSocial, telefono }: Props) {
  const [direcciones, setDirecciones] = useState<Direccion[]>([]);
  const [saldos, setSaldos] = useState<Saldos | null>(null);
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [alias, setAlias] = useState("Casa");
  const [dirTexto, setDirTexto] = useState("");
  const [referencias, setReferencias] = useState("");
  const [contactoRec, setContactoRec] = useState(razonSocial);
  const [telefonoRec, setTelefonoRec] = useState(telefono);
  const [punto, setPunto] = useState<Punto>(SUCRE_CENTRO);
  const [guardandoDir, setGuardandoDir] = useState(false);
  const [aviso, setAviso] = useState("");
  const [error, setError] = useState("");
  const [erroresCampos, setErroresCampos] = useState<string[]>([]);

  useEffect(() => {
    let activo = true;
    Promise.allSettled([
      apiCliente<unknown>("clientes/yo/direcciones"),
      apiCliente<Saldos>("clientes/yo/saldos"),
      apiCliente<unknown>("clientes/yo/notificaciones"),
    ]).then(([rDirs, rSaldos, rNotifs]) => {
      if (!activo) return;
      if (rDirs.status === "fulfilled") {
        setDirecciones(listaDe<Direccion>(rDirs.value).filter((d) => d.estado !== "inactiva"));
      }
      if (rSaldos.status === "fulfilled") {
        setSaldos(rSaldos.value);
      }
      if (rNotifs.status === "fulfilled") {
        setNotificaciones(listaDe<Notificacion>(rNotifs.value).slice(0, 8));
      }
      setCargando(false);
    });
    return () => {
      activo = false;
    };
  }, []);

  async function agregarDireccion(e: FormEvent) {
    e.preventDefault();
    if (!dirTexto.trim() || !contactoRec.trim() || !telefonoRec.trim()) {
      setError("Completa la dirección, persona de contacto y teléfono.");
      return;
    }
    setGuardandoDir(true);
    setAviso("");
    setError("");
    setErroresCampos([]);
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
      setDirecciones((prev) => [...prev, creada]);
      setDirTexto("");
      setReferencias("");
      setAviso("Dirección agregada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo agregar la dirección.");
      setErroresCampos(detalleCamposError(err));
    } finally {
      setGuardandoDir(false);
    }
  }

  async function desactivarDireccion(d: Direccion) {
    const id = d.direccionId ?? d.id;
    if (id === undefined) return;
    setAviso("");
    setError("");
    setErroresCampos([]);
    try {
      await apiCliente(`clientes/yo/direcciones/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          alias: d.alias ?? "Casa",
          direccion: d.direccion,
          referencias: d.referencias ?? null,
          latitud: d.latitud ?? -19.0332,
          longitud: d.longitud ?? -65.2627,
          contactoRecepcion: d.contactoRecepcion || razonSocial,
          telefonoRecepcion: d.telefonoRecepcion || telefono || "00000000",
          zonaId: d.zonaId ?? null,
          estado: "inactiva",
        }),
      });
      setDirecciones((prev) => prev.filter((x) => (x.direccionId ?? x.id) !== id));
      setAviso("Dirección desactivada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo desactivar la dirección.");
      setErroresCampos(detalleCamposError(err));
    }
  }

  async function marcarLeida(id: number) {
    try {
      await apiCliente(`clientes/yo/notificaciones/${id}/leer`, { method: "POST", body: "{}" });
      setNotificaciones((prev) => prev.map((n) => (n.notificacionId === id ? { ...n, leida: true } : n)));
    } catch {
      // Ignorar si ya fue marcada.
    }
  }

  return (
    <div style={{ display: "grid", gap: 24, marginTop: 28 }}>
      {error && (
        <div role="alert" className={`${styles.mensaje} ${styles.error}`}>
          <strong>{error}</strong>
          {erroresCampos.length > 0 && (
            <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
              {erroresCampos.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {aviso && (
        <p role="status" className={styles.mensaje}>
          {aviso}
        </p>
      )}

      {saldos && (
        <section className={styles.resumen}>
          <h2>Saldos y crédito</h2>
          <dl className={styles.datosCuenta}>
            <div>
              <dt>Deuda total</dt>
              <dd>{moneda(saldos.deudaTotal ?? 0)}</dd>
            </div>
            <div>
              <dt>Por pagar en pedidos pendientes</dt>
              <dd>{moneda(saldos.pendientePedidosNoEntregados ?? 0)}</dd>
            </div>
            <div>
              <dt>Crédito empresarial</dt>
              <dd>
                {saldos.tieneCreditoVigente
                  ? `Activo · Límite ${moneda(saldos.limiteCredito ?? 0)}`
                  : "Sin crédito activo"}
              </dd>
            </div>
          </dl>
        </section>
      )}

      <div className={styles.carritoGrid}>
        <section className={styles.resumen}>
          <h2>Mis direcciones</h2>
          {cargando ? (
            <p>Cargando direcciones…</p>
          ) : direcciones.length > 0 ? (
            <ul style={{ listStyle: "none", padding: 0, margin: "0 0 18px", display: "grid", gap: 10 }}>
              {direcciones.map((d, i) => (
                <li
                  key={d.direccionId ?? d.id ?? i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    alignItems: "center",
                    paddingBottom: 10,
                    borderBottom: "1px solid var(--tienda-borde, #dce7ed)",
                  }}
                >
                  <span>
                    <strong>{d.alias || "Dirección"}</strong> — {d.direccion}
                    {d.referencias ? ` (${d.referencias})` : ""}
                    {(d.contactoRecepcion || d.telefonoRecepcion) && (
                      <>
                        <br />
                        <small>Recibe: {[d.contactoRecepcion, d.telefonoRecepcion].filter(Boolean).join(" · ")}</small>
                      </>
                    )}
                    {typeof d.latitud === "number" && typeof d.longitud === "number" && (
                      <>
                        <br />
                        <small>
                          GPS: {d.latitud.toFixed(5)}, {d.longitud.toFixed(5)}{" "}
                          <a
                            href={`https://www.google.com/maps?q=${d.latitud},${d.longitud}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Ver en Google Maps ↗
                          </a>
                        </small>
                      </>
                    )}
                  </span>
                  <button type="button" className={styles.quitar} onClick={() => desactivarDireccion(d)}>
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Aún no registraste direcciones de entrega.</p>
          )}

          <form onSubmit={agregarDireccion} style={{ display: "grid", gap: 10 }}>
            <input value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Alias (Casa, Oficina…)" required />
            <input value={dirTexto} onChange={(e) => setDirTexto(e.target.value)} placeholder="Dirección completa" required />
            <input value={referencias} onChange={(e) => setReferencias(e.target.value)} placeholder="Referencias (opcional)" />
            <input value={contactoRec} onChange={(e) => setContactoRec(e.target.value)} placeholder="Persona que recibe" required />
            <input
              value={telefonoRec}
              onChange={(e) => setTelefonoRec(e.target.value)}
              type="tel"
              placeholder="Teléfono de quien recibe"
              required
            />
            <SelectorUbicacion punto={punto} cambiar={setPunto} />
            <button type="submit" className={styles.botonSecundario} disabled={guardandoDir}>
              {guardandoDir ? "Agregando…" : "+ Agregar dirección"}
            </button>
          </form>
        </section>

        <section className={styles.resumen}>
          <h2>Avisos recientes</h2>
          {cargando ? (
            <p>Cargando avisos…</p>
          ) : notificaciones.length > 0 ? (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
              {notificaciones.map((n) => (
                <li
                  key={n.notificacionId}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    alignItems: "center",
                    paddingBottom: 10,
                    borderBottom: "1px solid var(--tienda-borde, #dce7ed)",
                  }}
                >
                  <span>
                    {n.pedidoClienteId ? (
                      <>
                        <Link href={`/pedidos/${n.pedidoClienteId}`}>Pedido #{n.pedidoClienteId}</Link>:{" "}
                      </>
                    ) : null}
                    {n.mensaje}
                    {n.fechaHora ? (
                      <>
                        <br />
                        <small>{new Date(n.fechaHora).toLocaleString("es-BO")}</small>
                      </>
                    ) : null}
                  </span>
                  {!n.leida && (
                    <button type="button" className={styles.quitar} onClick={() => marcarLeida(n.notificacionId)}>
                      Marcar leída
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>Aquí verás las actualizaciones de tus pedidos y pagos.</p>
          )}
        </section>
      </div>
    </div>
  );
}
