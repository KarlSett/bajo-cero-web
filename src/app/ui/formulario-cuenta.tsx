"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import styles from "./formularios.module.css";

type Modo = "login" | "registro" | "empleado";

export default function FormularioCuenta({ modo, tipoLogin = "empleado" }: { modo: Modo; tipoLogin?: "empleado" | "cliente" }) {
  const router = useRouter();
  const login = modo === "login";
  const accesoDemo = login && tipoLogin === "empleado";
  const empleado = modo === "empleado";
  const [tipo, setTipo] = useState(login ? tipoLogin : "particular");
  const [estado, setEstado] = useState<"listo" | "enviando" | "exito" | "error">("listo");
  const [mensaje, setMensaje] = useState("");
  const empresa = tipo === "empresa";
  const titulo = accesoDemo ? "Acceso del personal" : login ? "Iniciar sesión" : empleado ? "Registrar empleado" : "Crea tu cuenta";

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formulario = event.currentTarget;
    const datos = new FormData(formulario);
    const texto = (campo: string) => String(datos.get(campo) ?? "").trim();

    if (accesoDemo) {
      router.push("/panel/demo?perfil=" + encodeURIComponent(texto("perfil")));
      return;
    }

    if (empleado) {
      setMensaje("Formulario validado con el rol seleccionado. Prueba local sin guardar datos.");
      setEstado("exito");
      return;
    }

    const usuario = texto("usuario");
    const contrasena = String(datos.get("contrasena") ?? "");
    const cuerpo = login ? { tipo, usuario, contrasena } : {
      tipo,
      nombreUsuario: usuario,
      contrasena,
      razonSocial: texto("razonSocial"),
      [empresa ? "nit" : "ci"]: texto("documento"),
      ...(texto("telefono") && { telefono: texto("telefono") }),
      ...(texto("correo") && { correo: texto("correo") }),
    };

    setEstado("enviando");
    setMensaje("");
    try {
      const respuesta = await fetch("/api/cuentas/" + modo, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      if (!respuesta.ok) {
        const detalle = respuesta.status === 409
          ? "Ya existe una cuenta con alguno de esos datos."
          : [401, 403].includes(respuesta.status)
            ? "La API rechazó el acceso. Revisa las credenciales y el estado de la cuenta."
            : respuesta.status >= 500
              ? "El servidor no pudo confirmar la operación. Comprueba el resultado antes de volver a enviar."
              : "La API rechazó los datos. Revisa los campos e inténtalo de nuevo.";
        throw new Error(detalle);
      }
      formulario.reset();
      setMensaje(login
        ? "La API aceptó tus credenciales. La sesión del panel está pendiente de integración."
        : "Cuenta registrada. Ya puedes ir a iniciar sesión. El acceso depende del estado de tu cuenta.");
      setEstado("exito");
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo completar la solicitud.");
      setEstado("error");
    }
  }

  const contenido = (
        <section className={empleado ? undefined : styles.tarjeta}>
          {login && <Link href="/" className={styles.regresar}>Volver a BajoCero</Link>}
          <h1>{titulo}</h1>
          <p>{accesoDemo ? "Selecciona un perfil para explorar el panel de demostración." : login ? "Ingresa las credenciales de tu cuenta de cliente." : empleado
            ? "Vista de desarrollo con roles de prueba."
            : "Elige si te registras como particular o empresa."}</p>
          {estado === "exito" && <p className={styles.exito} role="status">{mensaje}</p>}
          {estado === "error" && <p className={styles.error} role="alert">{mensaje}</p>}
          {!(modo === "registro" && estado === "exito") && (
            <form onSubmit={enviar}>
              <fieldset disabled={estado === "enviando"} className={styles.campos}>
                {modo === "registro" && (
                  <fieldset className={styles.selector}>
                    <legend>Tipo de cuenta</legend>
                    {[["particular", "Particular"], ["empresa", "Empresa"]].map(([valor, etiqueta]) => (
                      <label key={valor}>
                        <input type="radio" name="tipo" value={valor} checked={tipo === valor} onChange={() => setTipo(valor)} />
                        {etiqueta}
                      </label>
                    ))}
                  </fieldset>
                )}
                <div className={login ? styles.columna : styles.grilla}>
                  {empleado && <>
                    <label>Nombres <input name="nombres" required maxLength={100} /></label>
                    <label>Apellidos <input name="apellidos" required maxLength={100} /></label>
                    <label>CI <input name="ci" required maxLength={30} /></label>
                  </>}
                  {modo === "registro" && <>
                    <label>{empresa ? "Razón social" : "Nombre completo"} <input key={tipo + "-nombre"} name="razonSocial" required maxLength={150} /></label>
                    <label>{empresa ? "NIT" : "CI"} <input key={tipo + "-documento"} name="documento" required maxLength={30} /></label>
                  </>}
                  {accesoDemo ? (
                    <label>Perfil de prueba
                      <select name="perfil" defaultValue="admin">
                        <option value="admin">Administrador</option>
                        <option value="gerente">Gerente</option>
                        <option value="vendedor">Vendedor</option>
                      </select>
                      <small>Acceso simulado. No requiere credenciales.</small>
                    </label>
                  ) : <>
                  <label>Usuario <input name="usuario" autoComplete="username" required maxLength={60} /></label>
                  <label>Contraseña <input name="contrasena" type="password" autoComplete={login ? "current-password" : "new-password"} required minLength={login ? undefined : 8} />
                    {!login && <small>Mínimo 8 caracteres.</small>}
                  </label>
                  </>}
                  {!login && <>
                    <label>Teléfono <small>(opcional)</small><input name="telefono" type="tel" autoComplete="tel" maxLength={30} /></label>
                    <label>Correo <small>(opcional)</small><input name="correo" type="email" autoComplete="email" maxLength={120} /></label>
                  </>}
                  {empleado && <label>Rol de prueba
                    <select name="rol" required defaultValue="">
                      <option value="" disabled>Selecciona un rol</option>
                      <option value="administrador">Administrador</option>
                      <option value="gerente">Gerente</option>
                      <option value="vendedor">Vendedor</option>
                    </select>
                  </label>}
                </div>
                <button type="submit">{estado === "enviando" ? "Enviando…" : accesoDemo ? "Entrar al panel de prueba" : login ? "Entrar" : empleado ? "Probar formulario" : "Crear cuenta"}</button>
              </fieldset>
            </form>
          )}
          {!empleado && !accesoDemo && <p className={styles.pie}>{login ? <>¿Eres cliente y aún no tienes cuenta? <Link href="/registro">Crear cuenta</Link></> : <Link href="/login?tipo=cliente">Ir a iniciar sesión</Link>}</p>}
        </section>
  );

  if (empleado) return contenido;

  return (
    <div className={login ? styles.pantalla + " " + styles.loginVisual : styles.pantalla}>
      <aside className={styles.marca}>
        <Link className={styles.sello} href="/" aria-label="Volver a BajoCero"><svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C9 7 5 10.3 5 15a7 7 0 0 0 14 0c0-4.7-4-8-7-13Z" /></svg></Link>
        <p className={styles.etiqueta}>BAJOCERO · AGUA PURIFICADA Y DERIVADOS</p>
        <h2>{accesoDemo ? "Tu espacio de trabajo." : login ? "Qué gusto verte." : "Empieza con BajoCero."}</h2>
        <p>{accesoDemo ? "Explora las opciones de cada perfil del equipo." : "Una cuenta para tus compras como particular o empresa."}</p>
      </aside>
      <main className={styles.contenido}>
        {contenido}
      </main>
    </div>
  );
}
