import type { Celda, Reporte } from "@/negocio/reportes";

const codificador = new TextEncoder();
const tablaCrc = Uint32Array.from({ length: 256 }, (_, n) => {
  let valor = n;
  for (let i = 0; i < 8; i++) valor = valor & 1 ? 0xedb88320 ^ (valor >>> 1) : valor >>> 1;
  return valor;
});
const crc32 = (datos: Uint8Array) => {
  let crc = 0xffffffff;
  for (const byte of datos) crc = tablaCrc[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

/** Escribe números de 2 o 4 bytes en el orden que usa el formato ZIP. */
function bloque(...valores: [numero: number, bytes: 2 | 4][]) {
  const vista = new DataView(new ArrayBuffer(valores.reduce((total, [, bytes]) => total + bytes, 0)));
  let posicion = 0;
  for (const [numero, bytes] of valores) {
    if (bytes === 2) vista.setUint16(posicion, numero, true);
    else vista.setUint32(posicion, numero, true);
    posicion += bytes;
  }
  return new Uint8Array(vista.buffer);
}

/** Un .xlsx es un ZIP con archivos XML. Aquí se guardan sin comprimir. */
function crearZip(archivos: Record<string, string>) {
  const partes: Uint8Array<ArrayBuffer>[] = [];
  const indice: Uint8Array<ArrayBuffer>[] = [];
  let posicion = 0;
  for (const [nombre, texto] of Object.entries(archivos)) {
    const ruta = codificador.encode(nombre);
    const datos = codificador.encode(texto);
    // Versión, UTF-8, sin compresión, hora, fecha (01/01/1980), CRC, tamaños y largo del nombre.
    const comun: [number, 2 | 4][] = [[20, 2], [0x800, 2], [0, 2], [0, 2], [33, 2], [crc32(datos), 4], [datos.length, 4], [datos.length, 4], [ruta.length, 2], [0, 2]];
    const cabecera = bloque([0x04034b50, 4], ...comun);
    partes.push(cabecera, ruta, datos);
    indice.push(bloque([0x02014b50, 4], [20, 2], ...comun, [0, 2], [0, 2], [0, 2], [0, 4], [posicion, 4]), ruta);
    posicion += cabecera.length + ruta.length + datos.length;
  }
  const tamano = indice.reduce((total, parte) => total + parte.length, 0);
  const cantidad = Object.keys(archivos).length;
  return [...partes, ...indice, bloque([0x06054b50, 4], [0, 2], [0, 2], [cantidad, 2], [cantidad, 2], [tamano, 4], [posicion, 4], [0, 2])];
}

const escapar = (texto: string) =>
  texto.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const celda = (valor: Celda, estilo: number) =>
  typeof valor === "number"
    ? `<c s="${estilo}"><v>${valor}</v></c>`
    : `<c s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escapar(valor)}</t></is></c>`;

/** Crea un Excel real: los números se guardan como números para poder sumarlos. */
export function crearExcel({ columnas, filas }: Reporte) {
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const hojas = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const relaciones = "http://schemas.openxmlformats.org/package/2006/relationships";
  const documento = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const tipo = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const fila = (valores: Celda[], estilo: number) => `<row>${valores.map(v => celda(v, estilo)).join("")}</row>`;
  return crearZip({
    "[Content_Types].xml": `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/></Types>`,
    "_rels/.rels": `${xml}<Relationships xmlns="${relaciones}"><Relationship Id="rId1" Type="${documento}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${xml}<workbook xmlns="${hojas}" xmlns:r="${documento}"><sheets><sheet name="Reporte" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${xml}<Relationships xmlns="${relaciones}"><Relationship Id="rId1" Type="${documento}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${documento}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${xml}<styleSheet xmlns="${hojas}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF075E87"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `${xml}<worksheet xmlns="${hojas}"><cols><col min="1" max="${columnas.length}" width="22" customWidth="1"/></cols><sheetData>${fila(columnas, 1)}${filas.map(f => fila(f, 0)).join("")}</sheetData></worksheet>`,
  });
}

export function descargarExcel(nombre: string, reporte: Reporte) {
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(new Blob(crearExcel(reporte), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  enlace.download = `${nombre}.xlsx`;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}
