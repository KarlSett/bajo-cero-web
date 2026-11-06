export type Producto = {
  id: string; nombre: string; categoria: string; presentacion: string; precio: number;
  imagen: string; descripcion: string; pagina: number; etiqueta?: string;
};
// Fotografías, presentaciones y precios transcritos del catálogo oficial suministrado.
// Son precios del documento, no una consulta de existencias en tiempo real.
const foto = (nombre: string) => `/catalogo-oficial/${nombre}.webp`;
export const productos: Producto[] = [
  { id:"botellon-20-recarga", nombre:"Recarga de 20 litros", categoria:"Agua de mesa", presentacion:"Recarga · botellón retornable", precio:17, imagen:foto("botellon-20l"), descripcion:"Recarga de agua de mesa para tu botellón Bajo Cero de 20 litros. No incluye un envase nuevo.", pagina:3, etiqueta:"RETORNABLE" },
  { id:"botellon-20-nuevo", nombre:"Botellón de 20 litros", categoria:"Agua de mesa", presentacion:"Envase nuevo + contenido", precio:80, imagen:foto("botellon-20l"), descripcion:"Botellón nuevo de 20 litros. El precio incluye el contenido; la base dispensadora se vende por separado.", pagina:3 },
  { id:"botellon-10-recarga", nombre:"Recarga de 10 litros", categoria:"Agua de mesa", presentacion:"Recarga · botellón retornable", precio:14, imagen:foto("botellon-10l"), descripcion:"Recarga del botellón retornable de 10 litros. No incluye envase nuevo ni dispensador.", pagina:3, etiqueta:"RETORNABLE" },
  { id:"botellon-10-nuevo", nombre:"Botellón de 10 litros", categoria:"Agua de mesa", presentacion:"Envase nuevo + contenido", precio:70, imagen:foto("botellon-10l"), descripcion:"Botellón retornable nuevo con 10 litros de agua de mesa. Dispensador no incluido.", pagina:3 },
  { id:"botella-10", nombre:"Botella de 10 litros", categoria:"Agua de mesa", presentacion:"Unidad · no retornable", precio:19, imagen:foto("botella-10l"), descripcion:"Agua de mesa en botella de 10 litros no retornable, con asa para transportar.", pagina:3 },
  { id:"botella-5", nombre:"Botella de 5 litros", categoria:"Agua de mesa", presentacion:"Unidad · no retornable", precio:9.5, imagen:foto("botella-5l"), descripcion:"Botella de 5 litros de agua de mesa. Precio por unidad.", pagina:4 },
  { id:"botella-2-pack", nombre:"Botellas de 2 litros", categoria:"Agua de mesa", presentacion:"Pack de 6 unidades", precio:28, imagen:foto("botella-2l"), descripcion:"Seis botellas de 2 litros con tapa normal. Envases no retornables.", pagina:4, etiqueta:"PACK DE 6" },
  { id:"botella-1-sport", nombre:"Botellas de 1 litro sport", categoria:"Agua de mesa", presentacion:"Pack de 6 · tapa sport", precio:27, imagen:foto("botella-1l-sport"), descripcion:"Seis botellas de 1 litro con tapa tipo sport, no retornables.", pagina:4 },
  { id:"botella-1-normal", nombre:"Botellas de 1 litro", categoria:"Agua de mesa", presentacion:"Pack de 6 · tapa normal", precio:24, imagen:foto("botella-1l-normal"), descripcion:"Seis botellas de 1 litro con tapa normal, no retornables.", pagina:4 },
  { id:"botella-600-sport", nombre:"Botellas de 600 ml sport", categoria:"Agua de mesa", presentacion:"Pack de 6 · tapa sport", precio:20, imagen:foto("botella-600-sport"), descripcion:"Seis botellas de 600 ml con tapa tipo sport.", pagina:4 },
  { id:"botella-600-normal", nombre:"Botellas de 600 ml", categoria:"Agua de mesa", presentacion:"Pack de 6 · tapa normal", precio:18, imagen:foto("botella-600-normal"), descripcion:"Seis botellas de agua de mesa de 600 ml con tapa normal.", pagina:4 },
  { id:"mini-1-pack", nombre:"Minibotellones de 1 litro", categoria:"Agua de mesa", presentacion:"Pack de 4 · recargables", precio:56, imagen:foto("mini-rosa"), descripcion:"Minibotellones recargables de 1 litro. El catálogo indica colores azul, morado, rosado, verde, naranja y amarillo; color sujeto a disponibilidad.", pagina:5, etiqueta:"RECARGABLES" },
  { id:"agua-saborizada", nombre:"Agua saborizada de 600 ml", categoria:"Agua saborizada", presentacion:"Pack de 6 unidades", precio:21, imagen:foto("saborizada"), descripcion:"Sabores del catálogo: manzana, durazno, limón, fresa, pomelo, mandarina y naranja. El sabor se confirma antes del pedido.", pagina:5, etiqueta:"7 SABORES" },
  { id:"agua-sachet", nombre:"Sachet de agua de 400 ml", categoria:"Agua de mesa", presentacion:"Unidad · 400 ml", precio:0.6, imagen:foto("sachet"), descripcion:"Agua de mesa en bolsita de 400 ml. Precio por unidad: Bs 0,60.", pagina:5 },
  { id:"hielo-12", nombre:"Hielo en cubitos · 1,2 kg", categoria:"Hielo", presentacion:"Bolsa de 1,2 kg", precio:2.5, imagen:foto("hielo-12"), descripcion:"Hielo Bajo Cero en cubitos, presentación en bolsa de 1,2 kg.", pagina:5 },
  { id:"hielo-15", nombre:"Hielo en cubitos · 1,5 kg", categoria:"Hielo", presentacion:"Bolsa de 1,5 kg", precio:3.5, imagen:foto("hielo-15"), descripcion:"Hielo Bajo Cero en cubitos, presentación en bolsa de 1,5 kg.", pagina:5 },
  ...[
    ["frutilla","Frutilla",8], ["tumbo","Tumbo",8], ["durazno","Durazno",8],
    ["guayaba","Guayaba",8], ["pina","Piña",8], ["maracuya","Maracuyá",9],
  ].map(([id,nombre,precio]) => ({ id:`pulpa-${id}`,nombre:`Pulpa de ${String(nombre).toLowerCase()}`,categoria:"Pulpas de fruta",presentacion:"Pulpa congelada · 200 g",precio:Number(precio),imagen:foto(`pulpa-${id}`),descripcion:`Pulpa de ${String(nombre).toLowerCase()} congelada de 200 g. Para preparar jugos, postres, salsas, batidos y helados.`,pagina:6 })),
  { id:"equipo-agua", nombre:"Equipo de agua de mesa", categoria:"Equipos y dispensadores", presentacion:"Base + botellón de 20 litros", precio:120, imagen:foto("equipo-20l"), descripcion:"Equipo con base plástica para dispensar agua y botellón de 20 litros. El catálogo indica material virgen no tóxico.", pagina:3 },
  { id:"dispensador", nombre:"Dispensador", categoria:"Equipos y dispensadores", presentacion:"Base dispensadora · sin botellón", precio:60, imagen:foto("equipo-agua"), descripcion:"Dispensador disponible en blanco y azul, para botellón de 20 litros. El botellón de la fotografía se vende por separado.", pagina:3 },
];
export const categorias = ["Todos", "Agua de mesa", "Agua saborizada", "Hielo", "Pulpas de fruta", "Equipos y dispensadores"];
export const moneda = (valor: number) => new Intl.NumberFormat("es-BO", { style: "currency", currency: "BOB" }).format(valor);
