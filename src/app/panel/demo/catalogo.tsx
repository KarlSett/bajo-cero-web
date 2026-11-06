"use client";

import { useState, type FormEvent } from "react";
import styles from "./panel.module.css";

const inicial: { id: string; nombre: string; categoria: string; presentacion: string; precio: number; imagen?: string }[] = [
  { id: "agua-sachet", nombre: "Agua purificada", categoria: "Agua purificada", presentacion: "Sachet de 400 ml", precio: 0.6 },
  { id: "agua-saborizada", nombre: "Agua saborizada de limón", categoria: "Agua saborizada", presentacion: "Pack de 6 botellas de 600 ml", precio: 21 },
  { id: "hielo-12", nombre: "Hielo en cubitos", categoria: "Hielo", presentacion: "Bolsa de 1,2 kg", precio: 2.5 },
  { id: "hielo-15", nombre: "Hielo en cubitos", categoria: "Hielo", presentacion: "Bolsa de 1,5 kg", precio: 3.5 },
];

const categorias = ["Agua purificada", "Agua saborizada", "Hielo", "Pulpa de fruta"];

const moneda = new Intl.NumberFormat("es-BO", { style: "currency", currency: "BOB" });

export default function Catalogo() {
  const [productos, setProductos] = useState(inicial);
  const [consulta, setConsulta] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const visibles = productos.filter((p) => (!filtroCategoria || p.categoria === filtroCategoria) && [p.nombre, p.presentacion, p.categoria].some((valor) => valor.toLowerCase().includes(consulta.trim().toLowerCase())));
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<string>();
  const actual = productos.find((producto) => producto.id === editando);
  const [mensaje, setMensaje] = useState("");
  const [imagen, setImagen] = useState<string>();

  function agregar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    const nombre = String(datos.get("nombre") ?? "").trim();
    const presentacion = String(datos.get("presentacion") ?? "").trim();
    const precio = Number(datos.get("precio"));

    if (!nombre || !presentacion || !Number.isFinite(precio) || precio <= 0) {
      setMensaje("Completa el nombre, la presentación y un precio mayor a cero.");
      return;
    }

    const producto = {
      id: editando ?? crypto.randomUUID(),
      nombre,
      categoria: String(datos.get("categoria")),
      presentacion,
      precio,
      imagen,
    };
    setProductos((lista) => editando
      ? lista.map((item) => item.id === editando ? producto : item)
      : [producto, ...lista]);
    setMensaje(nombre + (editando ? " se actualizó en el catálogo de prueba." : " se agregó al catálogo de prueba."));
    setEditando(undefined);
    setAbierto(false);
    setImagen(undefined);
  }

  return (
    <>
      <div className={styles.catalogoCabecera}>
        <div><strong>{productos.length} productos</strong><p>Productos de muestra · Precios de referencia</p></div>
        <button className={styles.primario} onClick={() => { setAbierto(!abierto); setEditando(undefined); setImagen(undefined); setMensaje(""); }}>
          {abierto ? "Cancelar" : "+ Registrar producto"}
        </button>
      </div>
      {mensaje && <p role="status" className={styles.insignia}>{mensaje}</p>}
      {abierto && (
        <form key={editando ?? "nuevo"} onSubmit={agregar} className={styles.productoForm}>
          <label>Nombre del producto<input name="nombre" defaultValue={actual?.nombre} required maxLength={100} placeholder="Ej. Pulpa de mango" /></label>
          <label>Categoría<select name="categoria" defaultValue={actual?.categoria}>{categorias.map((categoria) => <option key={categoria}>{categoria}</option>)}</select></label>
          <label>Presentación<input name="presentacion" defaultValue={actual?.presentacion} required maxLength={60} placeholder="Ej. Bolsa de 1 kg" /></label>
          <label>Precio en bolivianos<input name="precio" defaultValue={actual?.precio} type="number" min="0.01" step="0.01" required placeholder="25.00" /></label>
          <label>Imagen del producto (opcional)
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
              const campo = event.currentTarget;
              const archivo = campo.files?.[0];
              setImagen(undefined);
              setMensaje("");
              if (!archivo) return;
              if (!["image/png", "image/jpeg", "image/webp"].includes(archivo.type) || archivo.size > 5 * 1024 * 1024) {
                campo.value = "";
                setMensaje("Elige una imagen JPG, PNG o WebP de hasta 5 MB.");
                return;
              }
              const lector = new FileReader();
              lector.onload = () => {
                if (campo.isConnected && campo.files?.[0] === archivo && typeof lector.result === "string") {
                  setImagen(lector.result);
                }
              };
              lector.onerror = () => setMensaje("No se pudo leer la imagen.");
              lector.readAsDataURL(archivo);
            }} />
            <small>JPG, PNG o WebP · Hasta 5 MB</small>
            {imagen && <span role="img" aria-label="Vista previa del producto" className={styles.fotoProducto} style={{ backgroundImage: `url(${imagen})` }} />}
          </label>
          <button type="submit" className={styles.primario}>{editando ? "Guardar cambios" : "Agregar producto"}</button>
        </form>
      )}
      <div className={styles.filtros}>
        <label>Buscar productos<input type="search" value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Nombre, presentación o categoría" /></label>
        <label>Categoría<select value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)}><option value="">Todas</option>{categorias.map((categoria) => <option key={categoria}>{categoria}</option>)}</select></label>
      </div>
      {visibles.length === 0 && <p>No hay productos que coincidan con los filtros.</p>}
      <div className={styles.productos}>
        {visibles.map((producto, indice) => (
          <article key={producto.id} className={styles.producto}>
            {producto.imagen ? <div role="img" aria-label={producto.nombre} className={styles.fotoProducto} style={{ backgroundImage: `url(${producto.imagen})` }} /> : <div className={styles.productoArte} data-tono={indice % 3} aria-hidden="true">✦</div>}
            <div className={styles.productoDatos}>
              <small>{producto.categoria} · {producto.presentacion}</small>
              <h3>{producto.nombre}</h3>
              <strong>{moneda.format(producto.precio)}</strong>
              <div className={styles.accionesProducto}>
                <button type="button" onClick={() => {
                  setEditando(producto.id);
                  setImagen(producto.imagen);
                  setMensaje("");
                  setAbierto(true);
                }}>Editar</button>
                <button type="button" onClick={() => {
                  if (!window.confirm("Eliminar " + producto.nombre + " del catálogo de prueba?")) return;
                  setProductos((lista) => lista.filter(({ id }) => id !== producto.id));
                  if (editando === producto.id) {
                    setEditando(undefined);
                    setImagen(undefined);
                    setAbierto(false);
                  }
                  setMensaje(producto.nombre + " se eliminó del catálogo de prueba.");
                }}>Eliminar</button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
