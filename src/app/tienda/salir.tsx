"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function Salir({ className }: { className?: string }) {
  const [error, setError] = useState(false);
  const router = useRouter();
  return <><button className={className} type="button" onClick={async () => { try { const r = await fetch("/api/sesion", { method: "DELETE" }); if (!r.ok) throw new Error(); router.replace("/"); router.refresh(); } catch { setError(true); } }}>Cerrar sesión</button>{error && <p role="alert">No se pudo cerrar la sesión. Inténtalo otra vez.</p>}</>;
}
