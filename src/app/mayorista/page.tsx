import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SITIO } from "@/lib/sitio";
import Marco from "../tienda/marco";
import Icono from "../tienda/icono";
import { moneda, productos } from "../tienda/datos";
import s from "../tienda/paginas.module.css";

export const metadata: Metadata = {
  title: "Compras para negocios y empresas",
  description:
    "Abastece tu tienda, oficina o evento con agua de mesa, hielo y equipos Bajo Cero. Cuenta empresarial con NIT, préstamo de envases y crédito aprobado.",
  alternates: { canonical: "/mayorista" },
  openGraph: {
    type: "website",
    locale: SITIO.idioma,
    siteName: SITIO.nombre,
    title: `Compras para negocios y empresas | ${SITIO.nombre}`,
    description: "Presentaciones para tiendas, oficinas y eventos con cuenta empresarial y préstamo de envases.",
    url: "/mayorista",
  },
};

const precio = (id: string) => productos.find(p => p.id === id);

const negocios = [
  { foto: "botella-600-normal", titulo: "Para tu tienda", texto: "Botellas para vender en tu mostrador o refrigerador.", categoria: "Agua de mesa",
    productos: ["botella-600-normal", "botella-1-normal", "agua-saborizada", "botella-2-pack"] },
  { foto: "equipo-20l", titulo: "Para tu oficina", texto: "Agua siempre a mano para tu equipo y tus visitas.", categoria: "Equipos y dispensadores",
    productos: ["botellon-20-recarga", "botellon-20-nuevo", "equipo-agua", "dispensador"] },
  { foto: "hielo-15", titulo: "Para tus eventos", texto: "Hielo y agua para fiestas, ferias y reuniones.", categoria: "Hielo",
    productos: ["hielo-15", "hielo-12", "botella-5", "botella-10"] },
];

// Funciones que el sistema ya ofrece a las cuentas de empresa.
const ventajas = [
  { icono: "escudo", titulo: "Compras con tu NIT", texto: "Tu cuenta de empresa queda registrada con tu NIT y razón social." },
  { icono: "persona", titulo: "Crédito para empresas", texto: "Con crédito aprobado, pagas tus pedidos dentro del plazo acordado." },
  { icono: "botella", titulo: "Préstamo de envases", texto: "Llevamos el control de los botellones y dispensers que te prestamos." },
  { icono: "buscar", titulo: "Historial de compras", texto: "Consulta tus pedidos, pagos y saldos cuando lo necesites." },
];

export default function Mayorista() {
  return (
    <Marco>
      <main className={s.pagina}>
        <header className={s.portada}>
          <div>
            <h1>Bajo Cero para<br /><em>tu negocio.</em></h1>
            <p>Agua de mesa, hielo y equipos para que a tu negocio no le falte nada. Crea tu cuenta de empresa y haz tus pedidos en minutos.</p>
            <div className={s.botones}>
              <Link href="/registro" className={s.botonClaro}>Crear cuenta de empresa <Icono nombre="flecha" /></Link>
              <Link href="/catalogo" className={s.botonBorde}>Ver el catálogo</Link>
            </div>
          </div>
          <div className={s.fotos} aria-hidden="true">
            <span><Image src="/catalogo-oficial/equipo-20l.webp" alt="" fill sizes="300px" priority /></span>
            <span><Image src="/catalogo-oficial/hielo-15.webp" alt="" fill sizes="220px" /></span>
          </div>
        </header>

        <section className={s.bloque} aria-labelledby="negocios">
          <div className={s.titulo}><h2 id="negocios">¿Qué tipo de negocio tienes?</h2><p>Estas son las presentaciones que más se piden en cada caso.</p></div>
          <div className={s.negocios}>
            {negocios.map(n => (
              <article key={n.titulo} className={s.negocio}>
                <div className={s.negocioFoto}><Image src={`/catalogo-oficial/${n.foto}.webp`} alt="" fill sizes="(max-width: 700px) 90vw, 400px" /></div>
                <div className={s.negocioTexto}>
                  <h3>{n.titulo}</h3>
                  <p>{n.texto}</p>
                  <ul className={s.lista}>
                    {n.productos.map(id => { const p = precio(id); return p && <li key={id}><span>{p.nombre}</span><strong>{moneda(p.precio)}</strong></li>; })}
                  </ul>
                  <Link className={s.enlace} href={`/catalogo?categoria=${encodeURIComponent(n.categoria)}`}>Ver productos</Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={s.bloque} aria-labelledby="ventajas">
          <div className={s.titulo}><h2 id="ventajas">Tu cuenta de empresa incluye</h2><p>Todo lo que necesitas para comprar de forma ordenada.</p></div>
          <div className={s.ventajas}>
            {ventajas.map(v => (
              <article key={v.titulo} className={s.ventaja}>
                <span className={s.icono}><Icono nombre={v.icono} /></span>
                <div><h3>{v.titulo}</h3><p>{v.texto}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section className={s.bloque} aria-labelledby="pasos">
          <div className={s.titulo}><h2 id="pasos">Empieza en tres pasos</h2></div>
          <ol className={s.pasos}>
            <li><h3>Crea tu cuenta</h3><p>Regístrate como empresa con tu NIT y los datos de contacto.</p></li>
            <li><h3>Arma tu pedido</h3><p>Elige las presentaciones y cantidades desde el catálogo.</p></li>
            <li><h3>Recibe o retira</h3><p>Elige entrega a domicilio o retiro en el local, y sigue tu pedido en línea.</p></li>
          </ol>
        </section>

        <section className={s.cierre}>
          <div><h2>¿Listo para hacer tu primer pedido?</h2><p>Solo necesitas tu NIT y un correo de contacto.</p></div>
          <Link href="/registro" className={s.boton}>Crear cuenta de empresa <Icono nombre="flecha" /></Link>
        </section>
      </main>
    </Marco>
  );
}
