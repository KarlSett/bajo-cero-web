import { redirect } from "next/navigation";

export default function NuevoEmpleado() {
  redirect("/panel?vista=empleados&alta=1");
}
