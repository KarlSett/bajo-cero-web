import { leerEstado, modificarEstado } from "@/negocio/almacen";
import { permisosDemo } from "@/negocio/permisos";
import type { Actor, Estado } from "@/negocio/tipos";
import { hoy } from "@/negocio/util";
import { ErrorPersonal, normalizar, type Empleado, type Rol } from "@/lib/personal";

export const perfilesDemo = {
  admin: "administrador",
  gerente: "gerente",
  vendedor: "vendedor",
  almacen: "almacenero",
  produccion: "produccion",
  reparto: "reparto",
} as const;
export type PerfilDemo = keyof typeof perfilesDemo;

/** Nombre para mostrar de cada rol. */
export const nombreRol = (rol: string) =>
  ({ administrador: "Administrador", gerente: "Gerente", vendedor: "Vendedor", almacenero: "Almacenero", produccion: "Producción", reparto: "Reparto" })[rol] ?? rol;

/** El perfil usa los permisos actuales de su rol, por eso los cambios se ven al momento. */
export function actorDePerfil(estado: Estado, perfil: PerfilDemo): Actor {
  const empleadoId = Object.keys(perfilesDemo).indexOf(perfil) + 1;
  const empleado = estado.empleados.find(e => e.empleadoId === empleadoId);
  const vigentes = empleado?.estado === "activo" ? empleado.roles.filter(r => r.vigente && (!r.fechaFin || r.fechaFin >= hoy())) : [];
  const permisos = vigentes.flatMap(v => {
    const rol = estado.roles.find(r => r.rolId === v.rolId);
    return rol?.estado === "activo" ? rol.permisos ?? [] : [];
  });
  return {
    tipo: "empleado",
    id: empleadoId,
    nombre: empleado ? `${empleado.nombres} ${empleado.apellidos}` : "Equipo",
    permisos: [...new Set(permisos)],
  };
}

function permisoNecesario(metodo: string, [recurso, , accion]: string[], partes: number) {
  if (recurso === "roles" || recurso === "permisos") {
    if (metodo === "GET") return "roles.leer";
    return metodo === "POST" ? "roles.crear" : "roles.actualizar";
  }
  if (metodo === "GET") return "empleados.leer";
  if (accion === "roles") return "roles.asignar";
  return partes === 1 ? "empleados.crear" : "empleados.desactivar";
}

const siguiente = (ids: number[]) => Math.max(0, ...ids) + 1;

function nuevaVigencia(estado: Estado, rolId: number, fechaFin: string | null = null) {
  const rol = estado.roles.find(r => r.rolId === Number(rolId));
  if (!rol || rol.estado !== "activo") throw new ErrorPersonal("Elige un rol activo.", 400);
  return { rolId: rol.rolId, nombre: rol.nombre, fechaInicio: hoy(), fechaFin, vigente: true };
}

function finalizar(empleado: Empleado, rolId?: number) {
  for (const rol of empleado.roles) {
    if (rol.vigente && (rolId === undefined || rol.rolId === rolId)) Object.assign(rol, { vigente: false, fechaFin: hoy() });
  }
}

function consultar(estado: Estado, url: URL, [recurso, id]: string[]) {
  if (recurso === "permisos") return permisosDemo;
  if (recurso === "roles") {
    if (id) return estado.roles.find(r => r.rolId === Number(id));
    return estado.roles.map(rol => ({
      ...rol,
      cantidadPermisos: rol.permisos?.length ?? 0,
      empleadosVigentes: estado.empleados.filter(e => e.roles.some(v => v.rolId === rol.rolId && v.vigente)).length,
    }));
  }
  if (recurso !== "empleados") throw new ErrorPersonal("Operación no disponible.", 404);
  if (id) return estado.empleados.find(e => e.empleadoId === Number(id));

  const texto = normalizar(url.searchParams.get("texto") ?? "");
  const filtro = url.searchParams.get("estado");
  const pagina = Number(url.searchParams.get("pagina") ?? 1);
  const tamano = Number(url.searchParams.get("tamano") ?? 10);
  const filas = estado.empleados.filter(e =>
    (!filtro || e.estado === filtro) && normalizar(`${e.nombres} ${e.apellidos} ${e.ci} ${e.nombreUsuario}`).includes(texto));
  return {
    items: filas.slice((pagina - 1) * tamano, pagina * tamano),
    paginacion: { pagina, total: filas.length, totalPaginas: Math.ceil(filas.length / tamano) },
  };
}

function modificarRol(estado: Estado, metodo: string, id: number, cuerpo: Partial<Rol>) {
  if (cuerpo.nombre && estado.roles.some(r => r.rolId !== id && r.nombre === cuerpo.nombre)) {
    throw new ErrorPersonal("Ya existe un rol con ese nombre.", 409);
  }
  if (metodo === "POST") {
    const rol = { ...cuerpo, rolId: siguiente(estado.roles.map(r => r.rolId)), estado: "activo" } as Rol;
    estado.roles.push(rol);
    return rol;
  }
  const rol = estado.roles.find(r => r.rolId === id);
  if (!rol) throw new ErrorPersonal("Rol no encontrado.", 404);
  if (rol.nombre === "administrador") throw new ErrorPersonal("El rol administrador está protegido.", 403);
  return Object.assign(rol, cuerpo);
}

type CuerpoEmpleado = Empleado & { rolId: number; fechaFin: string | null };

function modificarEmpleado(estado: Estado, metodo: string, partes: string[], cuerpo: CuerpoEmpleado, actor: Actor) {
  if (partes.length === 1) {
    if (estado.empleados.some(e => e.ci === cuerpo.ci || e.nombreUsuario === cuerpo.nombreUsuario)) {
      throw new ErrorPersonal("Ya existe un empleado con ese CI o usuario.", 409);
    }
    // La contraseña nunca se guarda en la demostración.
    const empleado: Empleado = {
      empleadoId: siguiente(estado.empleados.map(e => e.empleadoId)), nombres: cuerpo.nombres, apellidos: cuerpo.apellidos,
      ci: cuerpo.ci, nombreUsuario: cuerpo.nombreUsuario, estado: "activo", ingresoFecha: hoy(),
      roles: cuerpo.roles.map(r => nuevaVigencia(estado, r.rolId)),
    };
    estado.empleados.push(empleado);
    return empleado;
  }
  const empleado = estado.empleados.find(e => e.empleadoId === Number(partes[1]));
  if (!empleado) throw new ErrorPersonal("Cuenta no encontrada.", 404);
  if (partes[2] === "roles") {
    if (metodo === "POST") empleado.roles.push(nuevaVigencia(estado, cuerpo.rolId, cuerpo.fechaFin));
    else finalizar(empleado, Number(partes[3]));
  } else {
    if (empleado.empleadoId === actor.id) throw new ErrorPersonal("No puedes cambiar el estado de tu propia cuenta.", 400);
    empleado.estado = partes[2] === "desactivar" ? "inactivo" : "activo";
    if (empleado.estado === "inactivo") finalizar(empleado);
  }
  return empleado;
}

/** Adaptador local con el contrato de empleados y roles. Nunca solicita ni modifica datos en Render. */
export function crearApiDemo(perfil: PerfilDemo) {
  return async function apiDemo<T>(ruta: string, opciones?: RequestInit): Promise<T> {
    const url = new URL(ruta, "http://demo.local/");
    const partes = url.pathname.slice(1).split("/");
    const metodo = opciones?.method ?? "GET";
    const actor = actorDePerfil(leerEstado(), perfil);
    if (!actor.permisos.includes(permisoNecesario(metodo, partes, partes.length))) {
      throw new ErrorPersonal("Tu rol no tiene permiso para esta acción.", 403);
    }
    if (metodo === "GET") return structuredClone(consultar(leerEstado(), url, partes)) as T;

    const cuerpo = opciones?.body ? JSON.parse(String(opciones.body)) : {};
    return modificarEstado("Gestionar empleados y roles", actor.nombre, estado => structuredClone(
      partes[0] === "roles"
        ? modificarRol(estado, metodo, Number(partes[1]), cuerpo)
        : modificarEmpleado(estado, metodo, partes, cuerpo, actor),
    )) as T;
  };
}
