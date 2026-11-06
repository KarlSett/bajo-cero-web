import Link from "next/link";
import Marco from "../tienda/marco";
import Icono from "../tienda/icono";
import styles from "../tienda/tienda.module.css";
export default function Envios() {
  return <Marco><main className={styles.pagina}><header className={styles.cabeceraPagina}><p className={styles.etiqueta}>INFORMACIÓN DE ENTREGA</p><h1>¿Cómo recibir tus productos?</h1><p>Prepara tu selección en el catálogo. La cobertura, el costo y la fecha de entrega se confirman antes de realizar el pedido.</p></header><div className={styles.infoGrid}>{[
    ["buscar","1. Elige los productos","Revisa las fotos y presentaciones. En los botellones, distingue entre recarga y envase nuevo."],
    ["persona","2. Ingresa a tu cuenta","Identifícate como cliente particular o empresa. El carrito guarda tu selección en este dispositivo."],
    ["envio","3. Confirma la entrega","La zona de cobertura, la tarifa y el horario necesitan confirmación. Esta página no asigna una fecha de entrega."],
  ].map(([icono,titulo,texto]) => <article className={styles.infoCard} key={titulo}><Icono nombre={icono} /><h2>{titulo}</h2><p>{texto}</p></article>)}</div><Link href="/catalogo" className={styles.botonPrincipal}>Ir al catálogo <Icono nombre="flecha" /></Link></main></Marco>;
}
