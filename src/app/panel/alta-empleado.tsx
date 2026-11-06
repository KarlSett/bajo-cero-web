"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ErrorPersonal, mensajeError } from "@/lib/personal";
import { useApiPersonal } from "./acceso-api";
import s from "./centro.module.css";
export default function AltaEmpleado({ roles }: { roles: { id: number; nombre: string }[] }) {
  const apiPersonal = useApiPersonal();
  const [mensaje, setMensaje] = useState(""); const [error, setError] = useState(""); const [campos, setCampos] = useState<Record<string, string[]>>({}); const [enviando, setEnviando] = useState(false); const router = useRouter();
  const errorCampo = (campo: string) => Object.entries(campos).filter(([nombre]) => nombre.toLowerCase().split(".").pop() === campo.toLowerCase()).flatMap(([, valor]) => Array.isArray(valor) ? valor : [String(valor)]).join(" ");
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; const datos = new FormData(form); const texto = (c: string) => String(datos.get(c) || "").trim(); setEnviando(true); setMensaje(""); setError(""); setCampos({});
    try {
      await apiPersonal("empleados", { method: "POST", body: JSON.stringify({ nombres: texto("nombres"), apellidos: texto("apellidos"), ci: texto("ci"), nombreUsuario: texto("nombreUsuario"), contrasena: String(datos.get("contrasena") || ""), contacto: { telefono: texto("telefono") || null, correo: texto("correo") || null }, roles: [{ rolId: Number(datos.get("rol")) }] }) });
      form.reset(); setMensaje("Empleado registrado correctamente. Ya puedes consultarlo en el directorio."); router.refresh();
    } catch (e) { setError(mensajeError(e)); if (e instanceof ErrorPersonal) setCampos(e.campos); } finally { setEnviando(false); }
  }
  return <>{mensaje && <p role="status" className={s.success}>{mensaje}</p>}{error && <p role="alert" className={s.error}>{error}</p>}{!roles.length && <p className={s.notice}>No hay roles disponibles. Se necesita un rol activo para registrar al empleado.</p>}<form onSubmit={enviar} className={s.form}><p>Completa los datos del integrante y asigna el acceso que necesita.</p><fieldset disabled={enviando} style={{ border: 0, margin: 0, padding: 0 }}><div className={s.formGrid}>{[["nombres", "Nombres"], ["apellidos", "Apellidos"], ["ci", "CI"], ["nombreUsuario", "Usuario"]].map(([campo, nombre]) => <label key={campo}>{nombre}<input name={campo} required maxLength={campo === "ci" ? 30 : campo === "nombreUsuario" ? 60 : 100} aria-invalid={!!errorCampo(campo)} aria-describedby={errorCampo(campo) ? `error-${campo}` : undefined} />{errorCampo(campo) && <small id={`error-${campo}`} role="alert">{errorCampo(campo)}</small>}</label>)}<label>Contraseña<input type="password" name="contrasena" required minLength={8} autoComplete="new-password" aria-invalid={!!errorCampo("contrasena")} />{errorCampo("contrasena")}</label><label>Rol<select name="rol" required defaultValue=""><option value="" disabled>Selecciona un rol</option>{roles.map(r => <option value={r.id} key={r.id}>{r.nombre}</option>)}</select></label><label>Teléfono (opcional)<input name="telefono" type="tel" maxLength={30} />{errorCampo("telefono")}</label><label>Correo (opcional)<input name="correo" type="email" maxLength={120} />{errorCampo("correo")}</label></div></fieldset><div><button className={s.button} disabled={enviando || !roles.length}>{enviando ? "Registrando…" : "Registrar empleado"}</button></div></form></>;
}
