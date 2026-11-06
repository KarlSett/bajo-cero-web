export type EmpleadoFila = {
  id: number;
  nombres: string;
  apellidos: string;
  ci: string;
  nombreUsuario: string;
  rol: string;
  estado: "activo" | "inactivo";
  ingresoFecha: string;
};

export const equipoDemo: EmpleadoFila[] = [
  { id: 1, nombres: "Ana", apellidos: "Rojas", ci: "DEMO-101", nombreUsuario: "ana.demo", rol: "Administrador", estado: "activo", ingresoFecha: "2026-10-01" },
  { id: 2, nombres: "Carlos", apellidos: "Méndez", ci: "DEMO-102", nombreUsuario: "carlos.demo", rol: "Gerente", estado: "activo", ingresoFecha: "2026-10-12" },
  { id: 3, nombres: "Lucía", apellidos: "Vargas", ci: "DEMO-103", nombreUsuario: "lucia.demo", rol: "Vendedor", estado: "activo", ingresoFecha: "2026-10-19" },
  { id: 4, nombres: "Diego", apellidos: "Soto", ci: "DEMO-104", nombreUsuario: "diego.demo", rol: "Vendedor", estado: "inactivo", ingresoFecha: "2026-10-25" },
];
