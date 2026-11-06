"use client";
import Link from "next/link";
import type { ComponentProps } from "react";

export default function EnlacePanel({ href, ...props }: Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string }) {
  return <Link {...props} href={href} prefetch={false} onNavigate={evento => {
    const destino = new URL(href, window.location.origin);
    if (window.location.pathname !== "/panel" || destino.pathname !== "/panel" || destino.origin !== window.location.origin) return;
    evento.preventDefault();
    if (window.location.search !== destino.search) window.history.pushState(null, "", `${destino.pathname}${destino.search}`);
  }} />;
}
