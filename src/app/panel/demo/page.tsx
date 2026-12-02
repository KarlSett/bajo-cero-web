import { perfilesDemo, type PerfilDemo } from "./simulacion";
import VistaDemo from "./vista-demo";

export default async function PanelDemo({ searchParams }: { searchParams: Promise<{ perfil?: string; vista?: string; alta?: string }> }) {
  const { perfil = "", vista, alta } = await searchParams;
  return <VistaDemo perfil={perfil in perfilesDemo ? (perfil as PerfilDemo) : "admin"} vista={vista || "inicio"} alta={alta === "1"} />;
}
