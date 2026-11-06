import Link from "next/link";
import styles from "./portada.module.css";

export default function Home() {
  return (
    <header className={styles.barra}>
      <strong><span aria-hidden="true">B</span> BajoCero</strong>
      <nav aria-label="Accesos">
        <Link href="/login?tipo=empleado">Acceso empleados</Link>
        <Link className={styles.primario} href="/login">Iniciar sesión <span aria-hidden="true">↗</span></Link>
      </nav>
    </header>
  );
}
