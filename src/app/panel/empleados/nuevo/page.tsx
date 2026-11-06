import { redirect } from "next/navigation";

export default function NuevoEmpleado() {
  redirect("/panel/demo?perfil=admin&vista=empleados");
}
