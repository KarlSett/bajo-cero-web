import { productos as catalogo } from "@/app/tienda/datos";
import type { Empleado, Rol } from "@/lib/personal";
import { permisosPorRol } from "./permisos";
import type { Direccion, Estado, Producto, Punto } from "./tipos";
import { ahora, hoy, sumarDias } from "./util";

export const VERSION = 2;

/** Pesos aproximados (kg) para probar la capacidad. Se deben confirmar con la empresa. */
const pesos: Record<string, number> = {
  "botellon-20-recarga": 20.8, "botellon-20-nuevo": 20.8, "botellon-10-recarga": 10.5, "botellon-10-nuevo": 10.5,
  "botella-10": 10.3, "botella-5": 5.2, "botella-2-pack": 12.4, "botella-1-sport": 6.3, "botella-1-normal": 6.3,
  "mini-1-pack": 4.4, "agua-sachet": 0.41, "hielo-12": 1.2, "hielo-15": 1.5, "equipo-agua": 22.5, dispensador: 1.5,
};
const pesoDe = (id: string) => pesos[id] ?? (id.startsWith("pulpa") ? 0.2 : 3.8);

const descripciones: Record<string, string> = {
  administrador: "Coordina el equipo y administra todo el sistema.",
  gerente: "Consulta la operación, los reportes y autoriza créditos.",
  vendedor: "Atiende clientes, ventas, pagos, pedidos y préstamos.",
  almacenero: "Controla inventario, compras, insumos y pedidos.",
  produccion: "Gestiona recetas, lotes y órdenes de producción.",
  reparto: "Organiza vehículos, recorridos y entregas.",
};
const equipo: [nombres: string, apellidos: string, rol: string][] = [
  ["Ana", "Rojas", "administrador"], ["Carlos", "Méndez", "gerente"], ["Lucía", "Vargas", "vendedor"],
  ["Diego", "Soto", "almacenero"], ["Elena", "Quiroga", "produccion"], ["Marco", "Flores", "reparto"],
];

const rectangulo = (norte: number, sur: number, oeste: number, este: number): Punto[] =>
  [{ lat: norte, lng: oeste }, { lat: norte, lng: este }, { lat: sur, lng: este }, { lat: sur, lng: oeste }];
const direccion = (id: number, alias: string, texto: string, contacto: string, lat: number, lng: number): Direccion => ({
  id, alias, direccion: texto, referencias: "Portón azul, junto a la tienda de la esquina", contacto, telefono: "70000000", lat, lng, estado: "activo",
});

/** Datos ficticios. Los productos, precios y fotos vienen del catálogo oficial. */
export function crearSemilla(): Estado {
  const fecha = ahora();
  const inicio = sumarDias(hoy(), -60);
  const roles: Rol[] = equipo.map(([, , nombre], i) => ({
    rolId: i + 1, nombre, descripcion: descripciones[nombre], estado: "activo", permisos: permisosPorRol[nombre],
  }));
  const empleados: Empleado[] = equipo.map(([nombres, apellidos, rol], i) => ({
    empleadoId: i + 1, nombres, apellidos, ci: `DEMO-10${i + 1}`, nombreUsuario: `${rol}.demo`, estado: "activo", ingresoFecha: inicio,
    roles: [{ rolId: i + 1, nombre: rol, fechaInicio: inicio, fechaFin: null, vigente: true }],
  }));

  const familias = ["Para el hogar", "Para negocios", "Retornables", "Congelados"];
  const productos: Producto[] = catalogo.map(p => {
    const congelado = p.categoria === "Hielo" || p.categoria === "Pulpas de fruta";
    const equipoAgua = p.categoria === "Equipos y dispensadores";
    const retornable = p.id.includes("botellon");
    return {
      ...p, unidadVenta: p.presentacion.startsWith("Pack") ? "Pack" : "Unidad", pesoKg: pesoDe(p.id), minimo: 10,
      vence: !equipoAgua, diasAlerta: equipoAgua ? 0 : 20, retornable,
      familias: [1, ...(p.presentacion.startsWith("Pack") || retornable ? [2] : []), ...(retornable ? [3] : []), ...(congelado ? [4] : [])],
      receta: p.id === "botella-600-normal" ? [{ insumoId: 1, cantidad: 6 }, { insumoId: 2, cantidad: 6 }, { insumoId: 3, cantidad: 6 }]
        : p.id === "hielo-15" ? [{ insumoId: 4, cantidad: 1 }] : [],
      estado: "activo",
    };
  });
  const lotes = productos.map((p, i) => ({
    id: i + 1, codigo: `DEMO-${String(i + 1).padStart(3, "0")}`, productoId: p.id, ordenId: null,
    elaboracion: sumarDias(hoy(), -20), vencimiento: p.vence ? sumarDias(hoy(), i === 12 ? 12 : 90) : null,
    ingreso: fecha, costoUnitario: Math.round(p.precio * 55) / 100,
  }));

  return {
    version: VERSION,
    secuencias: {
      familias: 4, depositos: 2, lotes: lotes.length, insumos: 4, proveedores: 2, clientes: 2, direcciones: 2,
      zonas: 2, tarifas: 2, promociones: 2, tiposActivo: 2, prestamos: 1, vehiculos: 2, repartidores: 1, asignaciones: 1, compras: 1,
    },
    roles, empleados,
    familias: familias.map((nombre, i) => ({ id: i + 1, nombre, descripcion: "", estado: "activo" })),
    productos,
    depositos: [
      { id: 1, nombre: "Planta central", direccion: "Sucre", tipo: "Planta", capacidad: 5000, estado: "activo" },
      { id: 2, nombre: "Depósito de frío", direccion: "Sucre", tipo: "Frío", capacidad: 1500, estado: "activo" },
    ],
    lotes,
    existencias: lotes.map((lote, i) => ({
      loteId: lote.id, ubicacion: productos[i].familias.includes(4) ? "D2" : "D1",
      fisica: productos[i].id === "mini-1-pack" ? 8 : 60, reservada: 0, noApta: 0,
    })),
    movimientos: [], ajustes: [],
    insumos: [
      { id: 1, nombre: "Botella PET de 600 ml", descripcion: "", unidad: "unidades", minimo: 100, costoPromedio: 0.6, depositoId: 1, estado: "activo" },
      { id: 2, nombre: "Tapa para botella", descripcion: "", unidad: "unidades", minimo: 100, costoPromedio: 0.1, depositoId: 1, estado: "activo" },
      { id: 3, nombre: "Etiqueta de 600 ml", descripcion: "", unidad: "unidades", minimo: 100, costoPromedio: 0.15, depositoId: 1, estado: "activo" },
      { id: 4, nombre: "Bolsa para hielo de 1,5 kg", descripcion: "", unidad: "unidades", minimo: 50, costoPromedio: 0.4, depositoId: 2, estado: "activo" },
    ],
    existenciasInsumo: [
      { insumoId: 1, depositoId: 1, cantidad: 600 }, { insumoId: 2, depositoId: 1, cantidad: 800 },
      { insumoId: 3, depositoId: 1, cantidad: 500 }, { insumoId: 4, depositoId: 2, cantidad: 40 },
    ],
    proveedores: [
      { id: 1, razonSocial: "Distribuidora de Envases", nit: "1000001", direccion: "Sucre", contacto: "Rosa Pérez", telefonos: ["70000001"], correo: "ventas@example.com", descripcion: "Botellas y tapas", estado: "activo" },
      { id: 2, razonSocial: "Imprenta y Etiquetas", nit: "1000002", direccion: "Sucre", contacto: "Luis Arce", telefonos: ["70000002"], correo: "", descripcion: "Etiquetas y bolsas", estado: "activo" },
    ],
    compras: [{
      id: 1, proveedorId: 2, fecha: sumarDias(hoy(), -2), llegada: sumarDias(hoy(), 1), estado: "pedida",
      lineas: [{ insumoId: 4, cantidad: 200, costo: 0.38, recibida: 0 }], recepciones: [], observaciones: "", responsable: "Diego Soto",
    }],
    ordenes: [],
    clientes: [
      {
        id: 1, tipo: "particular", usuario: "valeria.demo", nombre: "Valeria Campos", ci: "DEMO-201", nit: "", telefono: "70000011",
        correo: "valeria@example.com", canal: "whatsapp", creditos: [], estado: "activo",
        direcciones: [direccion(1, "Casa", "Calle de ejemplo 123, zona central", "Valeria Campos", -19.0455, -65.2585)],
      },
      {
        id: 2, tipo: "empresa", usuario: "empresa.demo", nombre: "Cafetería del Centro", ci: "", nit: "1000003", telefono: "70000012",
        correo: "cafe@example.com", canal: "correo", estado: "activo",
        creditos: [{ estado: "habilitado", limite: 1500, plazoDias: 30, condiciones: "Pago en 30 días", responsable: "Carlos Méndez", fecha }],
        direcciones: [direccion(2, "Cafetería", "Avenida de ejemplo 45, zona norte", "Pedro Luna", -19.029, -65.262)],
      },
    ],
    zonas: [
      { id: 1, nombre: "Centro", descripcion: "Casco central", limites: rectangulo(-19.038, -19.06, -65.275, -65.245), estado: "activo" },
      { id: 2, nombre: "Norte", descripcion: "Barrios del norte", limites: rectangulo(-19.012, -19.038, -65.28, -65.24), estado: "activo" },
    ],
    tarifas: [
      { id: 1, zonaId: 1, costo: 8, inicio: fecha, fin: null },
      { id: 2, zonaId: 2, costo: 12, inicio: fecha, fin: null },
    ],
    promociones: [
      {
        id: 1, nombre: "Semana de pulpas", descripcion: "Lleva 3 o más pulpas y ahorra 10 %.", tipo: "porcentaje", valor: 10,
        productos: productos.filter(p => p.categoria === "Pulpas de fruta").map(p => p.id), cantidadMinima: 3,
        inicio, fin: sumarDias(hoy(), 60), combinable: true, estado: "activo",
      },
      {
        id: 2, nombre: "Packs para compartir", descripcion: "Bs 5 menos desde 2 packs de 600 ml.", tipo: "monto", valor: 5,
        productos: ["botella-600-normal", "botella-600-sport"], cantidadMinima: 2,
        inicio, fin: sumarDias(hoy(), 60), combinable: true, estado: "activo",
      },
    ],
    pedidos: [], ventas: [], pagos: [], reembolsos: [], comprobantes: [], notificaciones: [],
    tiposActivo: [
      { id: 1, nombre: "Botellón retornable", valor: 60, estado: "activo" },
      { id: 2, nombre: "Dispenser", valor: 60, estado: "activo" },
    ],
    prestamos: [{
      id: 1, clienteId: 2, tipoActivoId: 1, cantidad: 4, valorUnitario: 60, fecha: `${sumarDias(hoy(), -15)}T12:00:00.000Z`,
      plazo: sumarDias(hoy(), 15), devoluciones: [], cargos: [], responsable: "Lucía Vargas",
    }],
    vehiculos: [
      { id: 1, placa: "DEMO-01", marca: "Toyota", modelo: "Hilux", tipo: "Camioneta", capacidad: 900, kilometraje: 48000, soat: sumarDias(hoy(), 120), estado: "operativo" },
      { id: 2, placa: "DEMO-02", marca: "Suzuki", modelo: "Carry", tipo: "Furgoneta", capacidad: 600, kilometraje: 82500.5, soat: sumarDias(hoy(), 15), estado: "operativo" },
    ],
    repartidores: [{ id: 1, empleadoId: 6, nombre: "Marco Flores", telefono: "70000021", licencia: "DEMO-LIC", zona: "Centro y norte", estado: "activo" }],
    asignaciones: [{ id: 1, vehiculoId: 1, repartidorId: 1, inicio: fecha, fin: null }],
    recorridos: [], entregas: [], alertas: [], atenciones: [], auditoria: [],
  };
}
