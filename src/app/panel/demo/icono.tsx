const trazos: Record<string, string> = {
  inicio: "M3 10l9-7 9 7v10H3z M9 20v-7h6v7",
  catalogo: "M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10",
  clientes: "M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3 M21 21v-3a4 4 0 0 0-3-4 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 3a4 4 0 0 1 0 8",
  historial: "M3 12a9 9 0 1 1 2 6 M3 17v-5h5 M12 7v5l3 2",
  empleados: "M3 21v-3a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v3 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 11l2 2 4-4",
  roles: "M12 3l8 4v5c0 5-8 9-8 9s-8-4-8-9V7z M9 12l2 2 4-4",
};

export default function Icono({ nombre }: { nombre: string }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={trazos[nombre]} /></svg>;
}
