import { GET as consultar, POST as crear } from "../[...ruta]/route";
export const maxDuration = 60;
const contexto = () => ({ params: Promise.resolve({ ruta: ["empleados"] }) });
export async function GET(request: Request) { return consultar(request, contexto()); }
export async function POST(request: Request) { return crear(request, contexto()); }
