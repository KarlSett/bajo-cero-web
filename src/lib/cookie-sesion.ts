import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

type Identidad = { tipo: "cliente" | "empleado"; id: number; usuario: string; nombre: string; token?: string; cliente?: { tipo: string; razonSocial: string; ci: string; nit: string; telefono: string; correo: string } };
const nombreContexto = Buffer.from("bajocero-sesion-v1");

function clave() {
  const secreto = process.env.SESSION_SECRET;
  if (!secreto || Buffer.byteLength(secreto, "utf8") < 32) throw new Error("Configura SESSION_SECRET con al menos 32 caracteres aleatorios en el servidor.");
  return createHash("sha256").update(secreto).digest();
}

export function cifrarSesion(sesion: Identidad, vence: number): string {
  const iv = randomBytes(12);
  const cifrador = createCipheriv("aes-256-gcm", clave(), iv);
  cifrador.setAAD(nombreContexto);
  // La cookie contiene identidad mínima; los permisos vigentes se consultan a Render.
  const { tipo, id, usuario, nombre, token, cliente } = sesion;
  const contenido = Buffer.from(JSON.stringify({ sesion: { tipo, id, usuario, nombre, ...(token && { token }), ...(cliente && { cliente }) }, vence }));
  const cifrado = Buffer.concat([cifrador.update(contenido), cifrador.final()]);
  const cookie = ["v1", iv.toString("base64url"), cifrador.getAuthTag().toString("base64url"), cifrado.toString("base64url")].join(".");
  if (cookie.length > 3800) throw new Error("Los datos de sesión exceden el tamaño permitido.");
  return cookie;
}

export function descifrarSesion(cookie: string, ahora = Date.now()): Identidad | null {
  const llave = clave();
  try {
    const partes = cookie.split(".");
    if (partes.length !== 4 || partes[0] !== "v1" || cookie.length > 3800) return null;
    const iv = Buffer.from(partes[1], "base64url"); const tag = Buffer.from(partes[2], "base64url");
    if (iv.length !== 12 || tag.length !== 16) return null;
    const descifrador = createDecipheriv("aes-256-gcm", llave, iv);
    descifrador.setAAD(nombreContexto); descifrador.setAuthTag(tag);
    const plano = Buffer.concat([descifrador.update(Buffer.from(partes[3], "base64url")), descifrador.final()]);
    const datos = JSON.parse(plano.toString("utf8")); const sesion = datos.sesion;
    if (!Number.isFinite(datos.vence) || datos.vence <= ahora || datos.vence > ahora + 8 * 60 * 60 * 1000 + 60000) return null;
    if (!sesion || !["cliente", "empleado"].includes(sesion.tipo) || !Number.isSafeInteger(sesion.id) || sesion.id <= 0 || typeof sesion.nombre !== "string" || typeof sesion.usuario !== "string") return null;
    return sesion as Identidad;
  } catch { return null; }
}
