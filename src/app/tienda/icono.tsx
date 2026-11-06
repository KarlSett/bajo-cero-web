import type { ReactNode, SVGProps } from "react";
export default function IconoTienda({ nombre, ...props }: { nombre: string } & SVGProps<SVGSVGElement>) {
  const rutas: Record<string, ReactNode> = {
    gota: <><path d="M12 3C9 8 5 11 5 15a7 7 0 0 0 14 0c0-4-4-7-7-12Z" /><path d="M8 15a4 4 0 0 0 4 4" /></>,
    carrito: <><path d="M3 3h2l3 13h11l2-9H6" /><circle cx="9" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
    flecha: <path d="M5 12h14m-6-6 6 6-6 6" />,
    persona: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
    hielo: <path d="m12 3 9 5v9l-9 5-9-5V8l9-5Zm0 10 9-5M12 13 3 8m9 5v9" />,
    botella: <path d="M9 3h6v4l2 3v10H7V10l2-3V3Zm0 3h6M7 12h10M7 17h10" />,
    envio: <><path d="M3 5h11v12H3V5Zm11 5h4l3 4v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>,
    escudo: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></>,
    buscar: <><circle cx="10" cy="10" r="6" /><path d="m15 15 6 6" /></>,
    salir: <path d="M9 4H4v16h5m5-13 5 5-5 5m-6-5h11" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  };
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{rutas[nombre] || rutas.gota}</svg>;
}
