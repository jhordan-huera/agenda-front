import type { SpreadsheetSheet } from "@/features/clients/import/read-spreadsheet";
import { normalizeSearch } from "@/lib/format";
import type { ISODate } from "@/types";
import type { CellChange, CellValue } from "./workbook";

/** Los prospectos (spec 075), sin React: del Excel a la pantalla y de cada acción a sus celdas. */

export const PROSPECTS_SHEET = "Prospectos";
export const HISTORY_SHEET = "Historial";

/** Los de la lista de la celda «Estado». Otro escrito a mano se muestra tal cual. */
export const STATUSES = ["Por contactar", "Contactado", "Respondió", "Interesado", "Cliente", "No le interesa"] as const;
export const NOTE_KINDS = ["Respondió", "Llamada", "Demostración", "Nota"] as const;
const WROTE = "Le escribí";
/** Ya no hay nada que hacer con ellos: van al final y sus fechas no avisan. */
const CLOSED = new Set<string>(["Cliente", "No le interesa"]);

const PROSPECT_HEADERS = {
  name: "Negocio",
  type: "Tipo",
  zone: "Zona",
  phone: "Celular",
  website: "Página",
  status: "Estado",
  nextStep: "Próximo paso",
  nextDate: "Fecha del próximo paso",
  notes: "Notas",
} as const;
const HISTORY_HEADERS = { date: "Fecha", name: "Negocio", what: "Qué pasó", detail: "Detalle" } as const;

type ProspectField = keyof typeof PROSPECT_HEADERS;
type HistoryField = keyof typeof HISTORY_HEADERS;

export interface Prospect {
  /** Su fila en el Excel. */
  row: number;
  name: string;
  type: string;
  zone: string;
  phone: string;
  website: string;
  status: string;
  nextStep: string;
  /** null: sin fecha, o escrita de una forma que no se entiende. */
  nextDate: ISODate | null;
  notes: string;
}

export interface HistoryEntry {
  row: number;
  /** Como está en el Excel («23/12/2026»). */
  date: string;
  name: string;
  what: string;
  detail: string;
}

export interface ProspectsBook {
  prospects: Prospect[];
  history: HistoryEntry[];
  columns: { prospects: Record<ProspectField, number>; history: Record<HistoryField, number> };
  /** La primera fila libre de cada hoja. */
  next: { prospects: number; history: number };
}

/** Un Excel que no sirve, con lo que hay que corregir. */
export class ProspectsError extends Error {}

const key = (text: string) => normalizeSearch(text.trim());

function sheetNamed(sheets: SpreadsheetSheet[], name: string): SpreadsheetSheet {
  const sheet = sheets.find((candidate) => candidate.name === name);
  if (!sheet) throw new ProspectsError(`Al Excel le falta la hoja «${name}».`);
  return sheet;
}

function columnsOf<T extends string>(sheet: SpreadsheetSheet, headers: Record<T, string>): Record<T, number> {
  const titles = (sheet.rows[0] ?? []).map(key);
  const entries = Object.entries(headers) as [T, string][];
  const missing = entries.filter(([, title]) => !titles.includes(key(title))).map(([, title]) => `«${title}»`);
  if (missing.length) throw new ProspectsError(`En la hoja «${sheet.name}» falta${missing.length > 1 ? "n" : ""} ${missing.join(", ")} en la primera fila.`);
  return Object.fromEntries(entries.map(([field, title]) => [field, titles.indexOf(key(title)) + 1])) as Record<T, number>;
}

/** «24/12/2026» o «2026-12-24» → ISO; null si no es un día. */
export function dateFromCell(text: string): ISODate | null {
  const local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  const iso = local ? `${local[3]}-${local[2].padStart(2, "0")}-${local[1].padStart(2, "0")}` : text.trim();
  if (!/^\d{4}-\d\d-\d\d$/.test(iso)) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

/** Lee las dos hojas por los títulos de sus columnas (en cualquier orden, y con columnas de más). */
export function readBook(sheets: SpreadsheetSheet[]): ProspectsBook {
  const [first, second] = [sheetNamed(sheets, PROSPECTS_SHEET), sheetNamed(sheets, HISTORY_SHEET)];
  const columns = { prospects: columnsOf(first, PROSPECT_HEADERS), history: columnsOf(second, HISTORY_HEADERS) };
  const prospects: Prospect[] = [];
  const history: HistoryEntry[] = [];
  const next = { prospects: 2, history: 2 };
  const seen = new Set<string>();
  first.rows.forEach((cells, index) => {
    const at = (field: ProspectField) => cells[columns.prospects[field] - 1] ?? "";
    if (index === 0 || !Object.keys(PROSPECT_HEADERS).some((field) => at(field as ProspectField))) return;
    const row = index + 1;
    next.prospects = row + 1;
    const name = at("name");
    if (!name) throw new ProspectsError(`En «${PROSPECTS_SHEET}», la fila ${row} no tiene el nombre del negocio.`);
    if (seen.has(key(name))) throw new ProspectsError(`«${name}» está dos veces en «${PROSPECTS_SHEET}». Deja una fila o cámbiale el nombre a una.`);
    seen.add(key(name));
    prospects.push({
      row,
      name,
      type: at("type"),
      zone: at("zone"),
      phone: at("phone"),
      website: at("website"),
      status: at("status") || STATUSES[0],
      nextStep: at("nextStep"),
      nextDate: dateFromCell(at("nextDate")),
      notes: at("notes"),
    });
  });
  second.rows.forEach((cells, index) => {
    const at = (field: HistoryField) => cells[columns.history[field] - 1] ?? "";
    const entry = { row: index + 1, date: at("date"), name: at("name"), what: at("what"), detail: at("detail") };
    if (index === 0 || !(entry.date || entry.name || entry.what || entry.detail)) return;
    next.history = entry.row + 1;
    history.push(entry);
  });
  return { prospects, history, columns, next };
}

/** El historial de un negocio, lo más nuevo arriba (en el mismo día, lo último anotado). */
export function historyOf(book: ProspectsBook, name: string): HistoryEntry[] {
  const day = (entry: HistoryEntry) => dateFromCell(entry.date) ?? "";
  return book.history.filter((entry) => key(entry.name) === key(name)).sort((a, b) => day(b).localeCompare(day(a)) || b.row - a.row);
}

/** Su próximo paso es hoy o ya pasó. */
export const isDue = (prospect: Prospect, today: ISODate) => prospect.nextDate !== null && prospect.nextDate <= today && !CLOSED.has(prospect.status);

/** Primero los que tocan, después los que tienen fecha, los demás como están en el Excel y al final los cerrados. */
export function sortProspects(prospects: Prospect[]): Prospect[] {
  const group = (prospect: Prospect) => (CLOSED.has(prospect.status) ? 2 : prospect.nextDate ? 0 : 1);
  return [...prospects].sort((a, b) => group(a) - group(b) || (group(a) === 0 ? a.nextDate!.localeCompare(b.nextDate!) : 0) || a.row - b.row);
}

export type ProspectFilter = "all" | "due" | (string & {});

/** Los filtros que tienen a alguien, con cuántos: los estados de la lista primero y los escritos a mano después. */
export function filtersFor(prospects: Prospect[], today: ISODate): { value: ProspectFilter; label: string; count: number }[] {
  const custom = [...new Set(prospects.map((prospect) => prospect.status))].filter((status) => !(STATUSES as readonly string[]).includes(status));
  const states = [...STATUSES, ...custom].map((status) => ({ value: status, label: status, count: prospects.filter((prospect) => prospect.status === status).length }));
  return [
    { value: "all", label: "Todos", count: prospects.length },
    { value: "due", label: "Para hoy", count: prospects.filter((prospect) => isDue(prospect, today)).length },
    ...states.filter((state) => state.count > 0),
  ];
}

export function matches(prospect: Prospect, filter: ProspectFilter, search: string, today: ISODate): boolean {
  if (filter === "due" ? !isDue(prospect, today) : filter !== "all" && prospect.status !== filter) return false;
  const term = key(search);
  return !term || [prospect.name, prospect.zone, prospect.type].some((text) => key(text).includes(term));
}

/* ------------------------------------------------------------------------ De una acción a celdas -- */

const inProspects = (book: ProspectsBook, row: number, field: ProspectField, value: CellValue): CellChange => ({
  sheet: PROSPECTS_SHEET,
  row,
  column: book.columns.prospects[field],
  value,
});

/** Una línea nueva al final del historial. `offset`: si van varias en el mismo cambio. */
function historyRow(book: ProspectsBook, today: ISODate, name: string, what: string, detail: string, offset = 0): CellChange[] {
  const values: Record<HistoryField, CellValue> = { date: { date: today }, name, what, detail };
  return (Object.keys(values) as HistoryField[]).map((field) => ({
    sheet: HISTORY_SHEET,
    row: book.next.history + offset,
    column: book.columns.history[field],
    value: values[field],
  }));
}

/** El negocio como está ahora en el Excel (otra persona pudo cambiar su fila). */
function current(book: ProspectsBook, name: string): Prospect {
  const found = book.prospects.find((prospect) => key(prospect.name) === key(name));
  if (!found) throw new ProspectsError(`«${name}» ya no está en el Excel.`);
  return found;
}

export type ProspectEdit = Pick<Prospect, "status" | "nextStep" | "nextDate" | "notes">;

/** Sólo las celdas distintas. Un cambio de estado también queda en el historial. */
export function editProspect(book: ProspectsBook, name: string, edit: ProspectEdit, today: ISODate): CellChange[] {
  const prospect = current(book, name);
  const changes: CellChange[] = [];
  if (edit.status !== prospect.status) {
    changes.push(inProspects(book, prospect.row, "status", edit.status), ...historyRow(book, today, prospect.name, "Nota", `Estado: ${prospect.status} → ${edit.status}`));
  }
  if (edit.nextStep !== prospect.nextStep) changes.push(inProspects(book, prospect.row, "nextStep", edit.nextStep));
  if (edit.nextDate !== prospect.nextDate) changes.push(inProspects(book, prospect.row, "nextDate", edit.nextDate && { date: edit.nextDate }));
  if (edit.notes !== prospect.notes) changes.push(inProspects(book, prospect.row, "notes", edit.notes));
  return changes;
}

/** «Le escribí» con el mensaje y, si estaba por contactar, pasa a «Contactado». */
export function wroteTo(book: ProspectsBook, name: string, message: string, today: ISODate): CellChange[] {
  const prospect = current(book, name);
  const contacted = prospect.status === STATUSES[0] ? [inProspects(book, prospect.row, "status", STATUSES[1])] : [];
  return [...historyRow(book, today, prospect.name, WROTE, message.replace(/\s+/g, " ").trim()), ...contacted];
}

/** Una anotación. Si respondió y estaba sin respuesta, el estado pasa a «Respondió». */
export function noteAbout(book: ProspectsBook, name: string, what: string, detail: string, today: ISODate): CellChange[] {
  const prospect = current(book, name);
  const answered = what === "Respondió" && (prospect.status === STATUSES[0] || prospect.status === STATUSES[1]);
  return [...historyRow(book, today, prospect.name, what, detail.trim()), ...(answered ? [inProspects(book, prospect.row, "status", "Respondió")] : [])];
}

export type NewProspect = Pick<Prospect, "name" | "type" | "zone" | "phone" | "website" | "notes">;

export function addProspect(book: ProspectsBook, input: NewProspect): CellChange[] {
  if (book.prospects.some((prospect) => key(prospect.name) === key(input.name))) throw new ProspectsError(`«${input.name}» ya está en la lista.`);
  const values = { ...input, name: input.name.trim(), status: STATUSES[0] } as Partial<Record<ProspectField, string>>;
  return (Object.entries(values) as [ProspectField, string][]).map(([field, value]) => inProspects(book, book.next.prospects, field, value.trim()));
}

/** Lo que tiene el Excel del sistema y no el que se va a subir: se perdería al reemplazarlo. */
export function lostBy(book: ProspectsBook, uploaded: ProspectsBook): { prospects: string[]; history: number } {
  const names = new Set(uploaded.prospects.map((prospect) => key(prospect.name)));
  const line = (entry: HistoryEntry) => [entry.date, entry.name, entry.what, entry.detail].map(key).join("|");
  const left = uploaded.history.map(line);
  const history = book.history.filter((entry) => {
    const found = left.indexOf(line(entry));
    if (found >= 0) left.splice(found, 1);
    return found < 0;
  });
  return { prospects: book.prospects.filter((prospect) => !names.has(key(prospect.name))).map((prospect) => prospect.name), history: history.length };
}

/** El primer mensaje, según el tipo de negocio. Se puede cambiar antes de abrir WhatsApp. */
export function firstMessage(prospect: Prospect, sender: string): string {
  const type = key(prospect.type);
  const [who, people] = /odonto|dent/.test(type)
    ? ["consultorios dentales", "sus pacientes"]
    : /spa|estetic|bellez|unas|peluquer|barber/.test(type)
      ? ["spas y centros de estética", "sus clientes"]
      : /psico|fisio|nutri|medic|salud|clinic/.test(type)
        ? ["consultorios", "sus pacientes"]
        : ["negocios como el suyo", "sus clientes"];
  return (
    `Hola, ${prospect.name}. Soy ${sender}, de Agenda360.\n\n` +
    `Ayudamos a ${who} a que ${people} reserven solos en línea y confirmen si van, para no tener que contestar cada mensaje.\n\n` +
    "¿Le explico por aquí cómo funcionaría en el suyo?"
  );
}
