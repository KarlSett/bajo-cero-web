"use client";
import { useEffect, useState, type FormEvent } from "react";
import { apiCliente } from "@/lib/cliente";
import styles from "../tienda/tienda.module.css";

type Direccion = {
  direccionId?: number;
  id?: number;
  alias?: string;
  direccion: string;
  referencias?: string | null;
};

type Props = {
  razonSocial: string;
  telefono: string;
  correo: string;
};

function listaDe(datos: unknown): Direccion[] {
  if (Array.isArray(datos)) return datos as Direccion[];
  if (datos && typeof datos === "object") {
    const obj = datos as Record<string, unknown>;
    if (Array.isArray(obj.items)) return obj.items as Direccion[];
    if (Array.isArray(obj.direcciones)) return obj.direcciones as Direccion[];
  }
  return [];
}

export default function PerfilCliente({ razonSocial, telefono, correo }: Props) {
  const [nombre, setNombre] = useState(razonSocial);
  const [tel, setTel] = useState(telefono);
  const [mail, setMail] = useState(correo);
  const [canal, setCanal] = useState("whatsapp");
  const [direcciones, setDirecciones] = useState<Direccion[]>([]);
  const [cargandoDirs, setCargandoDirs] = useState(true);
  const [alias, setAlias] = useState("Casa");
  const [dirTexto, setDirTexto] = useState("");
  const [referencias, setReferencias] = useState("");
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [guardandoDir, setGuardandoDir] = useState(false);
  const [aviso, setAviso] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    apiCliente<unknown>("clientes/yo/direcciones")
      .then((res) => {
        if (activo) setDirecciones(listaDe(res));
      })
      .catch(() => {})
      .finally(() => {
        if (activo) setCargandoDirs(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  async function guardarPerfil(e: FormEvent) {
    e.preventDefault();
    setGuardandoPerfil(true);
    setAviso("");
    setError("");
    try {
      await apiCliente("clientes/yo", {
        method: "PUT",
        body: JSON.stringify({
          razonSocial: nombre.trim(),
          telefono: tel.trim() || null,
          correo: mail.trim() || null,
          preferidoCanal: canal,
        }),
      });
      setAviso("Tus datos de contacto se actualizaron.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron actualizar tus datos.");
    } finally {
      setGuardandoPerfil(false);
    }
  }

  async function agregarDireccion(e: FormEvent) {
    e.preventDefault();
    if (!dirTexto.trim()) return;
    setGuardandoDir(true);
    setAviso("");
    setError("");
    try {
      const creada = await apiCliente<Direccion>("clientes/yo/direcciones", {
        method: "POST",
        body: JSON.stringify({
          alias: alias.trim() || "Principal",
          direccion: dirTexto.trim(),
          referencias: referencias.trim() || null,
          latitud: -19.0332,
          longitud: -65.2627,
          estado: "activa",
        }),
      });
      setDirecciones((prev) => [...prev, creada]);
      setDirTexto("");
      setReferencias("");
      setAviso("Dirección agregada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo agregar la dirección.");
    } finally {
      setGuardandoDir(false);
    }
  }

  async function quitarDireccion(id: number) {
    setAviso("");
    setError("");
    try {
      await apiCliente(`clientes/yo/direcciones/${id}`, { method: "DELETE" });
      setDirecciones((prev) => prev.filter((d) => (d.direccionId ?? d.id) !== id));
      setAviso("Dirección eliminada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la dirección.");
    }
  }

  return (
    <div style={{ display: "grid", gap: 24, marginTop: 28 }}>
      {error && (
        <p role="alert" className={`${styles.mensaje} ${styles.error}`}>
          {error}
        </p>
      )}
      {aviso && (
        <p role="status" className={styles.mensaje}>
          {aviso}
        </p>
      )}

      <div className={styles.carritoGrid}>
        <section className={styles.resumen}>
          <h2>Actualizar datos de contacto</h2>
          <form onSubmit={guardarPerfil} style={{ display: "grid", gap: 12 }}>
            <label style={{ display: "grid", gap: 6 }}>
              <span>Nombre o razón social</span>
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span>Teléfono</span>
              <input type="tel" value={tel} onChange={(e) => setTel(e.target.value)} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span>Correo</span>
              <input type="email" value={mail} onChange={(e) => setMail(e.target.value)} />
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span>Canal de avisos</span>
              <select value={canal} onChange={(e) => setCanal(e.target.value)}>
                <option value="whatsapp">WhatsApp</option>
                <option value="correo">Correo electrónico</option>
              </select>
            </label>
            <button type="submit" className={styles.botonPrincipal} disabled={guardandoPerfil}>
              {guardandoPerfil ? "Guardando…" : "Guardar cambios"}
            </button>
          </form>
        </section>

        <section className={styles.resumen}>
          <h2>Mis direcciones</h2>
          {cargandoDirs ? (
            <p>Cargando direcciones…</p>
          ) : direcciones.length > 0 ? (
            <ul style={{ listStyle: "none", padding: 0, margin: "0 0 18px", display: "grid", gap: 10 }}>
              {direcciones.map((d, i) => {
                const id = d.direccionId ?? d.id;
                return (
                  <li
                    key={id ?? i}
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
                    </span>
                    {id !== undefined && (
                      <button type="button" className={styles.quitar} onClick={() => quitarDireccion(id)}>
                        Quitar
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>Aún no registraste direcciones de entrega.</p>
          )}

          <form onSubmit={agregarDireccion} style={{ display: "grid", gap: 10 }}>
            <input value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="Alias (Casa, Oficina…)" required />
            <input value={dirTexto} onChange={(e) => setDirTexto(e.target.value)} placeholder="Dirección completa" required />
            <input value={referencias} onChange={(e) => setReferencias(e.target.value)} placeholder="Referencias (opcional)" />
            <button type="submit" className={styles.botonSecundario} disabled={guardandoDir}>
              {guardandoDir ? "Agregando…" : "+ Agregar dirección"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
