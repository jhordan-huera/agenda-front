import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { ISODate } from "@/types";

/**
 * Cambia celdas de un .xlsx sin rehacerlo (spec 075): se edita el XML de la hoja y todo lo demás (formatos, listas, otras
 * hojas, columnas que agregó el dueño) queda byte por byte como estaba. Una celda nueva toma el formato de la de arriba.
 */

export type CellValue = string | { date: ISODate } | null;

export interface CellChange {
  sheet: string;
  /** Desde 1, como en Excel. */
  row: number;
  column: number;
  value: CellValue;
}

/** Un libro que no se puede cambiar, con el mensaje para quien lo subió. */
export class WorkbookError extends Error {}

const UNREADABLE = "No se pudo cambiar el Excel. Ábrelo en Excel, guárdalo de nuevo como .xlsx y súbelo otra vez.";
/** Lo más que puede ocupar abierto (un zip pequeño puede traer mucho adentro). */
const MAX_OPEN_BYTES = 30 * 1024 * 1024;

const decode = (text: string) =>
  text.replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, name: string) => {
    if (name[0] === "#") return String.fromCodePoint(name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
    return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[name] ?? whole;
  });
/** Sin los caracteres de control que un XML no admite (pueden llegar al pegar texto). */
const encode = (text: string) =>
  // oxlint-disable-next-line no-control-regex
  text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attribute = (attributes: string, name: string) => {
  const found = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attributes);
  return found ? decode(found[1] ?? found[2]) : null;
};

/** 1 → «A», 27 → «AA». */
export function columnName(column: number): string {
  let name = "";
  for (let rest = column; rest > 0; rest = Math.floor((rest - 1) / 26)) name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  return name;
}
const columnNumber = (name: string) => [...name].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0);

/** El número de serie de Excel de un día (el 1 de enero de 1900 es el 1, contando su 29 de febrero que no existió). */
const serialOf = (date: ISODate) => Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000) + 25_569;

/** El archivo de cada hoja, por su nombre. */
function sheetPaths(files: Record<string, Uint8Array>): Map<string, string> {
  const book = files["xl/workbook.xml"];
  const rels = files["xl/_rels/workbook.xml.rels"];
  if (!book || !rels) throw new WorkbookError(UNREADABLE);
  const targets = new Map<string, string>();
  for (const [, attributes] of strFromU8(rels).matchAll(/<Relationship\b([^>]*)>/g)) {
    const target = attribute(attributes, "Target") ?? "";
    targets.set(attribute(attributes, "Id") ?? "", target.startsWith("/") ? target.slice(1) : `xl/${target}`);
  }
  const paths = new Map<string, string>();
  for (const [, attributes] of strFromU8(book).matchAll(/<sheet\b([^>]*)>/g)) {
    const path = targets.get(attribute(attributes, "r:id") ?? "");
    if (path) paths.set(attribute(attributes, "name") ?? "", path);
  }
  return paths;
}

interface Row {
  attributes: string;
  cells: Map<number, string>;
}

function readRows(xml: string): Map<number, Row> {
  const rows = new Map<number, Row>();
  let last = 0;
  for (const [, attributes, inner = ""] of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    last = Number(attribute(attributes, "r")) || last + 1;
    const cells = new Map<number, string>();
    let column = 0;
    for (const [cell, cellAttributes] of inner.matchAll(/<c\b([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g)) {
      const reference = /^[A-Z]+/.exec(attribute(cellAttributes, "r") ?? "")?.[0];
      column = reference ? columnNumber(reference) : column + 1;
      cells.set(column, cell);
    }
    rows.set(last, { attributes, cells });
  }
  return rows;
}

const styleOf = (cell: string | undefined) => (cell ? attribute(/^<c\b([^>]*)/.exec(cell)![1], "s") : null);

function cellXml(row: number, column: number, value: CellValue, style: string | null): string {
  const head = `<c r="${columnName(column)}${row}"${style ? ` s="${style}"` : ""}`;
  if (value === null || value === "") return `${head}/>`;
  if (typeof value === "string") return `${head} t="inlineStr"><is><t xml:space="preserve">${encode(value)}</t></is></c>`;
  return `${head}><v>${serialOf(value.date)}</v></c>`;
}

function patchSheet(xml: string, changes: CellChange[]): { xml: string; removedFormula: boolean } {
  const data = /<sheetData\s*\/>|<sheetData\b[^>]*>([\s\S]*?)<\/sheetData>/.exec(xml);
  if (!data) throw new WorkbookError(UNREADABLE);
  const rows = readRows(data[1] ?? "");
  const touched = new Set<number>();
  let removedFormula = false;
  let lastColumn = 1;
  for (const { row, column, value } of changes) {
    let target = rows.get(row);
    if (!target) rows.set(row, (target = { attributes: ` r="${row}"`, cells: new Map() }));
    const before = target.cells.get(column);
    if (before && /<f\b/.test(before)) removedFormula = true;
    let style = styleOf(before);
    // El formato de la de arriba, sin llegar a la fila de los títulos.
    for (let above = row - 1; style === null && !before && above > 1; above--) style = styleOf(rows.get(above)?.cells.get(column));
    target.cells.set(column, cellXml(row, column, value, style));
    touched.add(row);
    lastColumn = Math.max(lastColumn, column);
  }
  const numbers = [...rows.keys()].sort((a, b) => a - b);
  const body = numbers
    .map((number) => {
      const { attributes, cells } = rows.get(number)!;
      const columns = [...cells.keys()].sort((a, b) => a - b);
      lastColumn = Math.max(lastColumn, columns.at(-1) ?? 1);
      // `spans` es sólo una pista de qué columnas usa la fila: si cambió, sobra.
      const own = touched.has(number) ? attributes.replace(/\s+spans\s*=\s*"[^"]*"/, "") : attributes;
      return `<row${own}>${columns.map((column) => cells.get(column)).join("")}</row>`;
    })
    .join("");
  const patched = xml.slice(0, data.index) + `<sheetData>${body}</sheetData>` + xml.slice(data.index + data[0].length);
  const used = `A1:${columnName(lastColumn)}${numbers.at(-1) ?? 1}`;
  return { xml: patched.replace(/(<dimension\b[^>]*\bref=")[^"]*"/, `$1${used}"`), removedFormula };
}

function openBook(book: Uint8Array): Record<string, Uint8Array> {
  try {
    let open = 0;
    return unzipSync(book, {
      filter: (file) => {
        open += file.originalSize;
        if (open > MAX_OPEN_BYTES) throw new WorkbookError(UNREADABLE);
        return true;
      },
    });
  } catch {
    throw new WorkbookError(UNREADABLE);
  }
}

/** Lo que se elige en las celdas de la plantilla: los estados, con su color, y lo que se anota en el historial. */
export interface BookLists {
  statuses: { name: string; color: string | null }[];
  kinds: string[];
}

/**
 * La plantilla con las listas de ahora (spec 078): trae el lugar de cada una, sin ningún valor. Sólo vale para la plantilla: en un
 * Excel del dueño las listas pueden estar en otro sitio.
 */
export function withLists(template: Uint8Array, { statuses, kinds }: BookLists): Uint8Array<ArrayBuffer> {
  const files = openBook(template);
  const paths = sheetPaths(files);
  const edit = (path: string | undefined, change: (xml: string) => string) => {
    if (!path || !files[path]) throw new WorkbookError(UNREADABLE);
    files[path] = strToU8(change(strFromU8(files[path])));
  };
  const listed = (names: string[]) => (xml: string) => xml.replace(/<formula1>"[^<]*"<\/formula1>/, () => `<formula1>"${encode(names.join())}"</formula1>`);
  const colored = statuses.filter((status) => status.color);
  const rules = colored.map(({ name }, at) => `<cfRule type="cellIs" priority="${at + 1}" operator="equal" dxfId="${at}"><formula>"${encode(name)}"</formula></cfRule>`);
  const fills = colored.map(({ color }) => `<dxf><fill><patternFill patternType="solid"><bgColor rgb="FF${color!.slice(1).toUpperCase()}"/></patternFill></fill></dxf>`);
  edit(paths.get("Prospectos"), (xml) =>
    listed(statuses.map((status) => status.name))(xml).replace(/(<conditionalFormatting\b[^>]*>)[\s\S]*?<\/conditionalFormatting>/, (_, open: string) => (rules.length ? `${open}${rules.join("")}</conditionalFormatting>` : "")),
  );
  edit(paths.get("Historial"), listed(kinds));
  edit("xl/styles.xml", (xml) => xml.replace(/<dxfs\b[^>]*>[\s\S]*?<\/dxfs>/, () => `<dxfs count="${fills.length}">${fills.join("")}</dxfs>`));
  return zipSync(files) as Uint8Array<ArrayBuffer>;
}

/** El mismo libro con esas celdas cambiadas. */
export function patchWorkbook(book: Uint8Array, changes: CellChange[]): Uint8Array<ArrayBuffer> {
  const files = openBook(book);
  const paths = sheetPaths(files);
  let removedFormula = false;
  for (const sheet of new Set(changes.map((change) => change.sheet))) {
    const path = paths.get(sheet);
    if (!path || !files[path]) throw new WorkbookError(UNREADABLE);
    const result = patchSheet(
      strFromU8(files[path]),
      changes.filter((change) => change.sheet === sheet),
    );
    files[path] = strToU8(result.xml);
    removedFormula ||= result.removedFormula;
  }
  // Excel guarda aparte el orden en que calcula las fórmulas: si se quitó una, esa lista ya no vale. La vuelve a hacer solo.
  if (removedFormula && files["xl/calcChain.xml"]) {
    delete files["xl/calcChain.xml"];
    for (const path of ["[Content_Types].xml", "xl/_rels/workbook.xml.rels"]) {
      files[path] = strToU8(strFromU8(files[path]).replace(/<(?:Override|Relationship)\b[^>]*calcChain[^>]*\/>/g, ""));
    }
  }
  return zipSync(files) as Uint8Array<ArrayBuffer>;
}
