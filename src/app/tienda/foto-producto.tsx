import Image from "next/image";
import type { Producto } from "./datos";
import styles from "./tienda.module.css";
export default function FotoProducto({ producto, portada = false }: { producto: Producto; portada?: boolean }) {
  return <div className={styles.fotoProducto} data-categoria={producto.categoria}>
    <Image src={producto.imagen} alt={`${producto.nombre}, ${producto.presentacion}`} fill unoptimized={producto.imagen.startsWith("data:") || producto.imagen.startsWith("http")} quality={producto.categoria === "Pulpas de fruta" ? 90 : 85} sizes={portada ? "(max-width: 600px) 45vw, (max-width: 800px) 45vw, 280px" : "(max-width: 600px) 45vw, (max-width: 1100px) 36vw, 320px"} className={styles.fotoRecortada} />
  </div>;
}
