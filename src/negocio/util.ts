import type { Estado, Punto } from "./tipos";

/** Error que se puede mostrar tal cual al usuario. */
export class ErrorNegocio extends Error {}

export function exigir(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new ErrorNegocio(mensaje);
}

export function buscar<T extends { id: number | string }>(lista: T[], id: T["id"], nombre: string): T {
  const registro = lista.find(r => r.id === id);
  exigir(registro, `No encontramos ${nombre}. Actualiza la página e inténtalo de nuevo.`);
  return registro;
}

export function siguienteId(estado: Estado, coleccion: string) {
  estado.secuencias[coleccion] = (estado.secuencias[coleccion] ?? 0) + 1;
  return estado.secuencias[coleccion];
}

export const ahora = () => new Date().toISOString();
/** Día calendario de Bolivia con formato AAAA-MM-DD. Evita errores al filtrar «hasta». */
export const dia = (fecha: string | Date) =>
  typeof fecha === "string" && fecha.length === 10
    ? fecha
    : new Date(fecha).toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
export const hoy = () => dia(new Date());

export function sumarDias(fecha: string, dias: number) {
  const resultado = new Date(`${fecha}T12:00:00Z`);
  resultado.setUTCDate(resultado.getUTCDate() + dias);
  return resultado.toISOString().slice(0, 10);
}

/** Suma meses sin saltar al siguiente: 31 de enero + 1 mes = último día de febrero. */
export function sumarMeses(fecha: string, meses: number) {
  const [anio, mes, numeroDia] = fecha.split("-").map(Number);
  const ultimoDia = new Date(Date.UTC(anio, mes - 1 + meses + 1, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes - 1 + meses, Math.min(numeroDia, ultimoDia))).toISOString().slice(0, 10);
}

export const fechaValida = (fecha: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(fecha) && !Number.isNaN(Date.parse(fecha)) && new Date(fecha).toISOString().startsWith(fecha);

export const redondear = (valor: number) => Math.round((valor + Number.EPSILON) * 100) / 100;
/** Cantidades de insumos: cuatro decimales, igual que la base de datos. */
export const precisar = (valor: number) => Math.round(valor * 10000) / 10000;
export const sumar = <T>(lista: T[], valor: (item: T) => number) => lista.reduce((total, item) => total + valor(item), 0);

export const enteroPositivo = (valor: number) => Number.isSafeInteger(valor) && valor > 0;
export const positivo = (valor: number) => Number.isFinite(valor) && valor > 0;
export const noNegativo = (valor: number) => Number.isFinite(valor) && valor >= 0;

export const correoValido = (correo: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
export const telefonoValido = (telefono: string) => /^\+?[\d\s-]{7,20}$/.test(telefono) && telefono.replace(/\D/g, "").length >= 7;

/** Distancia en línea recta, en kilómetros. */
export function distancia(a: Punto, b: Punto) {
  const rad = (grados: number) => (grados * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Comprueba si un punto está dentro de un polígono. */
export function dentroDe(punto: Punto, limites: Punto[]) {
  let dentro = false;
  for (let i = 0, j = limites.length - 1; i < limites.length; j = i++) {
    const a = limites[i];
    const b = limites[j];
    const cruza = a.lat > punto.lat !== b.lat > punto.lat;
    if (cruza && punto.lng < ((b.lng - a.lng) * (punto.lat - a.lat)) / (b.lat - a.lat) + a.lng) dentro = !dentro;
  }
  return dentro;
}
