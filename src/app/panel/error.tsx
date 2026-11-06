"use client";
import Link from "next/link";
import s from "./centro.module.css";
export default function ErrorPanel({ reset }: { reset: () => void }) { return <main><section className={s.surface}><h1>No pudimos abrir el panel.</h1><p>Vuelve a intentar. Si tu sesión terminó, ingresa nuevamente.</p><div className={s.actions}><button className={s.button} onClick={reset}>Reintentar</button><Link className={s.secondary} href="/login?tipo=empleado">Iniciar sesión</Link><Link className={s.secondary} href="/">Volver a la tienda</Link></div></section></main>; }
