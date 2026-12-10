"use client";

import Link from "next/link";
import Image from "next/image";
import Marca from "../tienda/marca";
import { textoTienda, titulosTienda } from "../tienda/fuentes";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { verificarConexionCuentas } from "./conexion-cuentas";
import styles from "./formularios.module.css";

type Modo = "login" | "registro" | "empleado";

export default function FormularioCuenta({ modo, tipoLogin = "empleado" }: { modo: Modo; tipoLogin?: "empleado" | "cliente" }) {
  const router = useRouter();
  const login = modo === "login";
  const accesoPersonal = login && tipoLogin === "empleado";
  const empleado = modo === "empleado";
  const [tipo, setTipo] = useState(login ? tipoLogin : "particular");
  const [estado, setEstado] = useState<"listo" | "enviando" | "exito" | "error">("listo");
  const [mensaje, setMensaje] = useState("");
  const [fase, setFase] = useState<"conexion" | "solicitud">("conexion");
  const [demora, setDemora] = useState(false);
  const [erroresCampos, setErroresCampos] = useState<Record<string, string[]>>({});
  const empresa = tipo === "empresa";
  const titulo = accesoPersonal ? "Acceso del personal" : login ? "Iniciar sesión" : empleado ? "Registrar empleado" : "Crea tu cuenta";

  useEffect(() => { if (!empleado) void verificarConexionCuentas().catch(() => {}); }, [empleado]);
  useEffect(() => {
    if (estado !== "enviando") return;
    const temporizador = setTimeout(() => setDemora(true), 8000);
    return () => clearTimeout(temporizador);
  }, [estado]);

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formulario = event.currentTarget;
    const datos = new FormData(formulario);
    const texto = (campo: string) => String(datos.get(campo) ?? "").trim();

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
    setErroresCampos({}); setDemora(false); setFase("conexion");
    try {
      await verificarConexionCuentas();
      setFase("solicitud");
      const respuesta = await fetch("/api/cuentas/" + modo, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(65000),
      });
      const resultado = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        setErroresCampos(resultado.errors || {});
        const detalle = respuesta.status === 409
          ? "Ya existe una cuenta con alguno de esos datos."
          : [401, 403].includes(respuesta.status)
            ? "La API rechazó el acceso. Revisa las credenciales y el estado de la cuenta."
            : respuesta.status >= 500
              ? "El servidor no pudo confirmar la operación. Comprueba el resultado antes de volver a enviar."
              : "La API rechazó los datos. Revisa los campos e inténtalo de nuevo.";
        throw new Error(resultado.mensaje || detalle);
      }
      if (login) {
        const retorno = new URLSearchParams(window.location.search).get("volver");
        const destino = accesoPersonal ? "/panel" : retorno === "/checkout" ? retorno : "/";
        router.push(destino);
        router.refresh();
        return;
      }
      formulario.reset();
      setMensaje(login
        ? "Sesión iniciada."
        : "Cuenta registrada. Ya puedes ir a iniciar sesión. El acceso depende del estado de tu cuenta.");
      setEstado("exito");
    } catch (error) {
      setMensaje(error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)
        ? "La web no recibió la confirmación a tiempo. Si estabas creando una cuenta, prueba iniciar sesión antes de registrarla otra vez."
        : error instanceof TypeError ? "No se pudo contactar con esta web. Revisa tu conexión y vuelve a abrir la página. Si enviaste el registro, prueba iniciar sesión antes de repetirlo."
        : error instanceof Error ? error.message : "No se pudo completar la solicitud.");
      setEstado("error");
    }
  }

  const contenido = (
        <section className={empleado ? undefined : styles.tarjeta}>
          {login && <Link href="/" className={styles.regresar}>Volver a Bajo Cero</Link>}
          <h1>{titulo}</h1>
          {login && <nav className={styles.accesos} aria-label="Tipo de acceso"><Link href="/login" aria-current={!accesoPersonal ? "page" : undefined}>Soy cliente</Link><Link href="/login?tipo=empleado" aria-current={accesoPersonal ? "page" : undefined}>Soy del equipo</Link></nav>}
          <p>{accesoPersonal ? "Ingresa con tu cuenta de trabajo. Verás las opciones disponibles para tu rol." : login ? "Ingresa las credenciales de tu cuenta de cliente." : empleado
            ? "Vista de desarrollo con roles de prueba."
            : "Elige si te registras como particular o empresa."}</p>
          {estado === "exito" && <p className={styles.exito} role="status">{mensaje}</p>}
          {estado === "error" && <p className={styles.error} role="alert">{mensaje}</p>}
          {Object.keys(erroresCampos).length > 0 && <ul className={styles.error} aria-label="Campos que necesitan revisión">{Object.entries(erroresCampos).flatMap(([campo, errores]) => (Array.isArray(errores) ? errores : [String(errores)]).map((error, i) => <li key={`${campo}-${i}`}>{campo}: {error}</li>))}</ul>}
          {estado === "enviando" && <p role="status" aria-live="polite">{fase === "conexion" ? demora ? "El servidor está tardando en responder. Todavía no hemos enviado tus datos." : "Comprobando conexión con el servicio de cuentas…" : demora ? "Solicitud enviada. Estamos esperando la confirmación; no vuelvas a enviarla." : login ? "Validando tu acceso…" : "Registrando tu cuenta…"}</p>}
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
                  <>
                  <label>Usuario <input name="usuario" autoComplete="username" required maxLength={60} /></label>
                  <label>Contraseña <input name="contrasena" type="password" autoComplete={login ? "current-password" : "new-password"} required minLength={login ? undefined : 8} />
                    {!login && <small>Mínimo 8 caracteres, con letras y números.</small>}
                  </label>
                  </>
                  {!login && <>
                    <label>Teléfono {!empleado && <small>(obligatorio)</small>}<input name="telefono" type="tel" autoComplete="tel" required={!empleado} minLength={empleado ? undefined : 6} maxLength={30} /></label>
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
                <button type="submit">{estado === "enviando" ? "Enviando…" : accesoPersonal ? "Entrar al panel" : login ? "Entrar a mi cuenta" : empleado ? "Probar formulario" : "Crear cuenta"}</button>
              </fieldset>
            </form>
          )}
          {!empleado && !accesoPersonal && <p className={styles.pie}>{login ? <>¿Eres cliente y aún no tienes cuenta? <Link href="/registro">Crear cuenta</Link></> : <Link href="/login?tipo=cliente">Ir a iniciar sesión</Link>}</p>}
          {accesoPersonal && <p className={styles.pie}><Link href="/panel/demo">Explorar el panel de demostración</Link> · Sin datos reales</p>}
        </section>
  );

  if (empleado) return contenido;

  return (
    <div className={`${styles.pantalla} ${login ? styles.loginVisual : styles.registroVisual} ${textoTienda.variable} ${titulosTienda.variable}`}>
      <aside className={`${styles.marca} ${!login ? styles.marcaRegistro : ""}`}>
        <Link className={styles.sello} href="/" aria-label="Volver a Bajo Cero"><Marca tono={login ? "original" : "adaptable"} /></Link>
        {login ? <>
          <p className={styles.etiqueta}>BAJO CERO · AGUA PURIFICADA Y DERIVADOS</p>
          <h2>{accesoPersonal ? "Tu espacio de trabajo." : "Qué gusto verte."}</h2>
          <p>{accesoPersonal ? "El equipo que lleva la pureza más lejos." : "Una cuenta para tus compras como particular o empresa."}</p>
        </> : <>
          <div className={styles.textoRegistro}>
            <p className={styles.etiqueta}>TUS COMPRAS, A TU MANERA</p>
            <h2>Empieza con<br />Bajo Cero.</h2>
            <p>Una cuenta para tus compras como particular o empresa.</p>
          </div>
          <div className={styles.imagenRegistro} aria-hidden="true"><Image src="/catalogo-oficial/equipo-20l.webp" alt="" fill sizes="(max-width: 420px) 76px, (max-width: 700px) 110px, 220px" quality={85} className={styles.productoRegistro} /></div>
          <p className={styles.origenRegistro}>De Chuquisaca, para tu mesa.</p>
        </>}
      </aside>
      <main className={styles.contenido}>
        {contenido}
      </main>
    </div>
  );
}
