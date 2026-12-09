import Marco from "./marco";
import styles from "./tienda.module.css";

export default function CargandoPagina({ etiqueta, titulo }: { etiqueta: string; titulo: string }) {
  return (
    <Marco>
      <main className={styles.pagina}>
        <header className={styles.cabeceraPagina}>
          <p className={styles.etiqueta}>{etiqueta}</p>
          <h1>{titulo}</h1>
          <p role="status" aria-live="polite">Cargando datos…</p>
        </header>
        <div className={styles.resumen}>
          <p className={styles.nota} style={{ marginTop: 0 }}>
            Consultando la información de tu cuenta en Bajo Cero…
          </p>
        </div>
      </main>
    </Marco>
  );
}
