/** Solo permite volver a rutas internas de la tienda. */
export default function rutaVolver(ruta?: string) {
  return ruta && /^\/(demo|catalogo|carrito)(\/|$)/.test(ruta) ? ruta : "/catalogo";
}
