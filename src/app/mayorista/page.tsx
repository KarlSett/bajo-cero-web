import Image from "next/image";
import Link from "next/link";
import Marco from "../tienda/marco";
import Icono from "../tienda/icono";
import styles from "../tienda/tienda.module.css";
export default function Mayorista() {
  return <Marco><main className={styles.pagina}><header className={styles.cabeceraPagina}><p className={styles.etiqueta}>COMPRAS PARA EMPRESAS</p><h1>Bajo Cero para tu negocio.</h1><p>Botellones para la oficina, packs para tu tienda y hielo para tus eventos. Consulta las presentaciones del catálogo y crea una cuenta de empresa.</p></header><div className={styles.infoGrid}>{[
    ["botella-600-normal","Para tu tienda","Botellas con tapa normal o sport, en packs de seis. También hay agua saborizada de 600 ml."],
    ["equipo-20l","Para tu oficina","Equipos de agua de mesa, botellones retornables y recargas de 10 y 20 litros."],
    ["hielo-15","Para tus eventos","Hielo en cubitos en bolsas de 1,2 y 1,5 kg, agua de mesa y saborizadas."],
  ].map(([foto,titulo,texto]) => <article className={styles.infoCard} key={titulo}><div className={styles.infoFoto}><Image src={`/catalogo-oficial/${foto}.webp`} alt={titulo + ": productos Bajo Cero"} fill sizes="(max-width:600px) 80vw, 30vw" /></div><h2>{titulo}</h2><p>{texto}</p></article>)}</div><div className={styles.botones}><Link href="/registro" className={styles.botonPrincipal}>Crear cuenta de empresa <Icono nombre="flecha" /></Link><Link href="/catalogo" className={styles.botonVidrio}>Ver todas las presentaciones</Link></div><p className={styles.nota}>Los precios publicados son los del catálogo oficial. Las condiciones por volumen requieren confirmación; no se aplican descuentos automáticos.</p></main></Marco>;
}
