import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { consultarContextoAuth, leerSesion, sesionPublica } from "@/lib/sesion";
import PanelCliente from "./panel-cliente";
import Loading from "./loading";

export const metadata: Metadata = { title: "Panel de gestión", robots: { index: false, follow: false } };

export default async function Panel() {
  const sesion = await leerSesion();
  if (!sesion) redirect("/login?tipo=empleado");
  if (sesion.tipo !== "empleado") redirect("/");
  let error = "";
  try {
    const contexto = await consultarContextoAuth(sesion, false);
    sesion.permisos = Array.isArray(contexto.permisos) ? contexto.permisos.map((p: string | { codigo: string }) => typeof p === "string" ? p : p.codigo) : [];
    sesion.roles = Array.isArray(contexto.roles) ? contexto.roles.map((r: string | { nombre: string }) => typeof r === "string" ? r : r.nombre) : [];
  } catch (e) {
    if (e && typeof e === "object" && "estado" in e && (e.estado === 401 || e.estado === 403)) redirect("/login?tipo=empleado&sesion=expirada");
    error = "No se pudo actualizar el acceso desde Render. Vuelve a cargar el panel para consultar los permisos vigentes.";
  }
  return <Suspense fallback={<Loading />}><PanelCliente key={`${sesion.id}:${sesion.permisos.join(",")}`} sesionInicial={sesionPublica(sesion)!} errorInicial={error} /></Suspense>;
}
