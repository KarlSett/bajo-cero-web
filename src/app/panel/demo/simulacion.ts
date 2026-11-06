import { ErrorPersonal, normalizar, type Empleado, type Permiso, type Rol } from "@/lib/personal";
export const permisosDemo: Permiso[] = [
  ["empleados.leer", "Consultar cuentas de empleados"], ["empleados.crear", "Registrar empleados"], ["empleados.desactivar", "Desactivar y reactivar cuentas"],
  ["roles.leer", "Consultar roles y permisos"], ["roles.crear", "Crear roles"], ["roles.actualizar", "Modificar roles y sus permisos"], ["roles.asignar", "Asignar roles y finalizar vigencias"],
  ["clientes.leer", "Consultar clientes"], ["clientes.historial.leer", "Consultar compras y pedidos"],
].map(([codigo, descripcion], i) => ({ permisoId: i + 1, codigo, descripcion }));
export const perfilesDemo = {
  admin: { nombre: "Administrador", permisos: [...permisosDemo.map(p => p.codigo), "catalogo.demo"] },
  gerente: { nombre: "Gerente", permisos: ["catalogo.demo", "empleados.leer"] },
  vendedor: { nombre: "Vendedor", permisos: ["clientes.leer", "clientes.historial.leer"] },
};
const iniciales: Rol[] = [
  { rolId: 1, nombre: "administrador", descripcion: "Coordina el equipo y administra los accesos del sistema.", estado: "activo", permisos: permisosDemo.map(p => p.codigo) },
  { rolId: 2, nombre: "gerente", descripcion: "Consulta el equipo y el catálogo de productos.", estado: "activo", permisos: ["empleados.leer"] },
  { rolId: 3, nombre: "vendedor", descripcion: "Atiende clientes y consulta sus compras y pedidos.", estado: "activo", permisos: ["clientes.leer", "clientes.historial.leer"] },
];
const personas = [["Ana", "Rojas", "ana.demo", 1], ["Carlos", "Méndez", "carlos.demo", 2], ["Lucía", "Vargas", "lucia.demo", 3], ["Diego", "Soto", "diego.demo", 3]];
type Estado = { roles: Rol[]; empleados: Empleado[] };
const nueva = (): Estado => ({ roles: structuredClone(iniciales), empleados: personas.map(([nombres, apellidos, usuario, rolId], i) => ({ empleadoId: i + 1, nombres: String(nombres), apellidos: String(apellidos), nombreUsuario: String(usuario), ci: `DEMO-10${i + 1}`, estado: i === 3 ? "inactivo" : "activo", ingresoFecha: "2026-10-01", roles: [{ rolId: Number(rolId), nombre: iniciales[Number(rolId) - 1].nombre, fechaInicio: "2026-10-01", fechaFin: i === 3 ? "2026-11-01" : null, vigente: i !== 3 }] })) });

/** Adaptador local explícito: nunca solicita ni modifica datos en Render. */
export function crearApiDemo(perfil: keyof typeof perfilesDemo) {
  let estado: Estado | null = null;
  function leer() {
    if (!estado) {
      try { const guardado = sessionStorage.getItem("bajocero-demo-sprint3-v1"); estado = guardado ? JSON.parse(guardado) : nueva(); } catch { estado = nueva(); }
    }
    return estado!;
  }
  const guardar = () => { try { sessionStorage.setItem("bajocero-demo-sprint3-v1", JSON.stringify(estado)); } catch {} };
  return async function apiDemo<T>(ruta: string, opciones?: RequestInit): Promise<T> {
    const datos = leer(); const url = new URL(ruta, "http://demo.local/"); const partes = url.pathname.slice(1).split("/"); const metodo = opciones?.method || "GET";
    const cuerpo = opciones?.body ? JSON.parse(String(opciones.body)) : {};
    const permiso = metodo === "GET" ? partes[0] === "roles" || partes[0] === "permisos" ? "roles.leer" : partes[0] === "clientes" ? "clientes.leer" : "empleados.leer" : partes[0] === "roles" ? metodo === "POST" ? "roles.crear" : "roles.actualizar" : partes[2] === "roles" ? "roles.asignar" : partes.length === 1 ? "empleados.crear" : "empleados.desactivar";
    if (!perfilesDemo[perfil].permisos.includes(permiso)) throw new ErrorPersonal("Este perfil de prueba no tiene permiso para esta acción.", 403);
    let respuesta: unknown = {};
    if (partes[0] === "permisos") respuesta = permisosDemo;
    else if (partes[0] === "roles") {
      const rol = datos.roles.find(r => r.rolId === Number(partes[1]));
      if (metodo === "GET") respuesta = partes[1] ? rol : datos.roles.map(r => ({ ...r, cantidadPermisos: r.permisos?.length || 0, empleadosVigentes: datos.empleados.filter(e => e.roles.some(v => v.rolId === r.rolId && v.vigente)).length }));
      else {
        if (metodo === "POST") {
          if (datos.roles.some(r => r.nombre === cuerpo.nombre)) throw new ErrorPersonal("Ya existe un rol con ese nombre.", 409);
          const creado = { ...cuerpo, rolId: Math.max(0, ...datos.roles.map(r => r.rolId)) + 1, estado: "activo" } as Rol;
          datos.roles.push(creado); respuesta = creado;
        } else if (rol && rol.nombre !== "administrador") {
          if (!partes[2] && datos.roles.some(r => r.rolId !== rol.rolId && r.nombre === cuerpo.nombre)) throw new ErrorPersonal("Ya existe un rol con ese nombre.", 409);
          Object.assign(rol, cuerpo); respuesta = rol;
        } else throw new ErrorPersonal("El rol administrador está protegido.", 403);
      }
    } else if (partes[0] === "empleados") {
      const empleado = datos.empleados.find(e => e.empleadoId === Number(partes[1]));
      if (metodo === "GET") {
        if (partes[1]) respuesta = empleado;
        else {
          const consulta = normalizar(url.searchParams.get("texto") || ""); const estadoFiltro = url.searchParams.get("estado");
          const filas = datos.empleados.filter(e => (!estadoFiltro || e.estado === estadoFiltro) && normalizar(`${e.nombres} ${e.apellidos} ${e.ci} ${e.nombreUsuario}`).includes(consulta));
          const pagina = Number(url.searchParams.get("pagina") || 1); const tamano = Number(url.searchParams.get("tamano") || 10);
          respuesta = { items: filas.slice((pagina - 1) * tamano, pagina * tamano), paginacion: { pagina, total: filas.length, totalPaginas: Math.ceil(filas.length / tamano) } };
        }
      } else if (partes.length === 1) {
        if (datos.empleados.some(e => e.ci === cuerpo.ci || e.nombreUsuario === cuerpo.nombreUsuario)) throw new ErrorPersonal("Ya existe un empleado con ese CI o usuario.", 409);
        const creado: Empleado = { empleadoId: Math.max(0, ...datos.empleados.map(e => e.empleadoId)) + 1, nombres: cuerpo.nombres, apellidos: cuerpo.apellidos, ci: cuerpo.ci, nombreUsuario: cuerpo.nombreUsuario, estado: "activo", ingresoFecha: new Date().toISOString().slice(0, 10), roles: cuerpo.roles.map((r: { rolId: number }) => ({ rolId: r.rolId, nombre: datos.roles.find(v => v.rolId === r.rolId)?.nombre || "", vigente: true, fechaInicio: new Date().toISOString().slice(0, 10), fechaFin: null })) };
        datos.empleados.push(creado); respuesta = creado;
      } else if (empleado) {
        if (partes[2] === "roles") {
          if (metodo === "POST") empleado.roles.push({ rolId: cuerpo.rolId, nombre: datos.roles.find(r => r.rolId === cuerpo.rolId)?.nombre || "", fechaInicio: new Date().toISOString().slice(0, 10), fechaFin: cuerpo.fechaFin, vigente: true });
          else empleado.roles.filter(r => r.rolId === Number(partes[3]) && r.vigente).forEach(r => { r.vigente = false; r.fechaFin = new Date().toISOString().slice(0, 10); });
        } else {
          empleado.estado = partes[2] === "desactivar" ? "inactivo" : "activo";
          if (empleado.estado === "inactivo") empleado.roles.forEach(r => { r.vigente = false; r.fechaFin = new Date().toISOString().slice(0, 10); });
        }
        respuesta = empleado;
      } else throw new ErrorPersonal("Cuenta de prueba no encontrada.", 404);
    }
    if (metodo !== "GET") guardar();
    return structuredClone(respuesta) as T;
  };
}
