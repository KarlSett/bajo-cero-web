import VistaDemo from "./vista-demo";
export default async function PanelDemo({ searchParams }: { searchParams: Promise<{ perfil?: string; vista?: string; alta?: string }> }) {
  const { perfil, vista, alta } = await searchParams;
  return <VistaDemo perfil={perfil === "gerente" || perfil === "vendedor" ? perfil : "admin"} vista={vista || "inicio"} alta={alta === "1"} />;
}
