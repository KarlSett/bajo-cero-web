import FormularioCuenta from "../ui/formulario-cuenta";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string | string[] }>;
}) {
  const { tipo } = await searchParams;
  return <FormularioCuenta modo="login" tipoLogin={tipo === "empleado" ? "empleado" : "cliente"} />;
}
