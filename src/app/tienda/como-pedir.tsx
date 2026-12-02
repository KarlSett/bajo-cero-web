import Image from "next/image";
import Link from "next/link";
import s from "./como-pedir.module.css";

const pasos = [
  { foto: "botella-600-normal", titulo: "Elige", texto: "Agua, hielo, pulpas y equipos. Agrega al carrito lo que necesites." },
  { foto: "hielo-15", titulo: "Revisa", texto: "Comprueba tus productos y elige entre entrega a domicilio o retiro." },
  { foto: "botellon-20l", titulo: "Sigue tu pedido", texto: "Mira cómo avanza, desde la preparación hasta que llega a tus manos." },
];

export default function ComoPedir() {
  return (
    <section className={s.seccion} data-revelar>
      <svg className={s.ola} viewBox="0 0 2880 90" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 45c240-60 480-60 720 0s480 60 720 0 480-60 720 0 480 60 720 0v45H0z" />
      </svg>
      <div className={s.contenido}>
        <header><h2>Pedir es así de fácil.</h2><p>Conoce cómo será tu pedido, paso a paso.</p></header>
        <ol>
          {pasos.map((paso, i) => (
            <li key={paso.titulo}>
              <div><Image src={`/catalogo-oficial/${paso.foto}.webp`} alt="" fill sizes="(max-width: 800px) 60vw, 300px" quality={90} /></div>
              <b>{i + 1}</b><h3>{paso.titulo}</h3><p>{paso.texto}</p>
            </li>
          ))}
        </ol>
        <Link href="/catalogo">Empezar mi pedido</Link>
      </div>
    </section>
  );
}
