const trazos: Record<string, string> = {
  inicio: "M3 10l9-7 9 7v10H3z M9 20v-7h6v7",
  catalogo: "M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10",
  productos: "M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10",
  clientes: "M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3 M21 21v-3a4 4 0 0 0-3-4 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 3a4 4 0 0 1 0 8",
  historial: "M3 12a9 9 0 1 1 2 6 M3 17v-5h5 M12 7v5l3 2",
  empleados: "M3 21v-3a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v3 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 11l2 2 4-4",
  roles: "M12 3l8 4v5c0 5-8 9-8 9s-8-4-8-9V7z M9 12l2 2 4-4",
  "venta-local": "M3 3h2l3 12h10l3-8H6 M9 20h.01 M17 20h.01 M13 8v5 M10.500 10.500h5",
  pedidos: "M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6",
  ventas: "M3 6h18v12H3z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M6 9v.01 M18 15v.01",
  promociones: "M20 12l-8 8-9-9V3h8z M7.500 7.500h.01 M10 14l4-4",
  prestamos: "M8 3h8v3l2 3v12H6V9l2-3z M6 13h12 M6 17h12",
  inventario: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
  produccion: "M3 21V9l6 4V9l6 4V4h6v17z M7 17h2 M12 17h2 M17 17h1",
  compras: "M5 4h14v17H5z M9 2h6v4H9z M8 11h8 M8 15h5",
  insumos: "M9 3h6 M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3 M8 15h8",
  proveedores: "M4 21V5h9v16 M13 10h7v11 M2 21h20 M7 9h3 M7 13h3 M7 17h3",
  reparto: "M3 6h11v10H3z M14 10h4l3 3v3h-7 M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M19 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  vehiculos: "M4 16v-4l2-6h12l2 6v4z M4 12h16 M7 16v3 M17 16v3 M7 14h.01 M17 14h.01",
  zonas: "M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12z M14.500 9a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0",
  alertas: "M6 17V10a6 6 0 1 1 12 0v7l2 2H4z M10 21h4",
  reportes: "M4 20V4 M4 20h16 M8 16v-5 M12 16V7 M16 16v-8",
  auditoria: "M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z M16 16l5 5 M8 11l2 2 4-4",
};

export default function Icono({ nombre }: { nombre: string }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={trazos[nombre] ?? trazos.catalogo} /></svg>;
}
