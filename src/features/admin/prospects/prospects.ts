import type { SpreadsheetSheet } from "@/features/clients/import/read-spreadsheet";
import { normalizeSearch } from "@/lib/format";
import { addDaysISO, getDayOfWeek } from "@/lib/time";
import type { ISODate, ProspectOp, ProspectsSheet, ProspectValues } from "@/types";
import type { CellChange, CellValue } from "./workbook";

/**
 * Los prospectos (specs 075 y 076), sin React: del Excel o de la hoja de Google a la pantalla, y de cada acción a sus cambios
 * (`ProspectOp`). La hoja los recibe así; para el Excel, `excelCells` los pasa a celdas.
 */

export const PROSPECTS_SHEET = "Prospectos";
export const HISTORY_SHEET = "Historial";

/** Los de la lista de la celda «Estado». Otro escrito a mano se muestra tal cual. */
export const STATUSES = ["Por contactar", "Contactado", "Respondió", "Interesado", "Cliente", "No le interesa"] as const;
export const NOTE_KINDS = ["Respondió", "Llamada", "Demostración", "Nota"] as const;
const WROTE = "Le escribí";
/** Ya no hay nada que hacer con ellos: van al final y sus fechas no avisan. */
const CLOSED = new Set<string>(["Cliente", "No le interesa"]);
/** Lo que sigue en cada estado y en cuántos días: se pone solo y se puede cambiar (spec 076, 2026-12-23). */
const FOLLOW_UPS = new Map([
  ["Contactado", { nextStep: "Volver a escribirle", days: 3 }],
  ["Respondió", { nextStep: "Contestarle", days: 0 }],
  ["Interesado", { nextStep: "Mostrarle la agenda", days: 1 }],
]);
const AUTOMATIC_STEPS = new Set([...FOLLOW_UPS.values()].map((followUp) => followUp.nextStep));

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
  /** Su orden en la lista (en el Excel, su fila). */
  row: number;
  name: string;
  /** La especialidad: en la hoja de Google, su pestaña. */
  type: string;
  zone: string;
  phone: string;
  website: string;
  status: string;
  nextStep: string;
  /** null: sin fecha, o escrita de una forma que no se entiende. */
  nextDate: ISODate | null;
  notes: string;
  /** El próximo paso y su fecha no están escritos: salen del estado y del último contacto, y se guardan con el próximo cambio. */
  suggested: boolean;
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
  /** Sólo en el Excel: en qué columna está cada dato y la primera fila libre de cada hoja. */
  excel: {
    columns: { prospects: Record<ProspectField, number>; history: Record<HistoryField, number> };
    next: { prospects: number; history: number };
  } | null;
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

type NextStep = Pick<Prospect, "nextStep" | "nextDate">;

/** Dentro de unos días; si cae domingo, el lunes. */
function inDays(from: ISODate, days: number): ISODate {
  const date = addDaysISO(from, days);
  return days > 0 && getDayOfWeek(date) === 0 ? addDaysISO(date, 1) : date;
}

/**
 * Lo que sigue al pasar a un estado. Lo que escribió alguien no se pisa: sólo se le pone fecha si no tiene o si ya pasó. Con un
 * cliente, quien no se interesa o quien falta contactar, lo automático se quita.
 */
export function nextFor(status: string, before: NextStep, today: ISODate): NextStep {
  const own = before.nextStep ? !AUTOMATIC_STEPS.has(before.nextStep) : before.nextDate !== null;
  const followUp = FOLLOW_UPS.get(status);
  if (!followUp) return own || !(CLOSED.has(status) || status === STATUSES[0]) ? before : { nextStep: "", nextDate: null };
  if (own && before.nextDate !== null && before.nextDate >= today) return before;
  return { nextStep: own && before.nextStep ? before.nextStep : followUp.nextStep, nextDate: inDays(today, followUp.days) };
}

/** A los ya contactados sin próximo paso (o que otra persona cambió en la hoja) les sale solo, contado desde su última anotación. */
function withNextSteps(prospects: Prospect[], history: HistoryEntry[]): Prospect[] {
  const last = new Map<string, ISODate>();
  for (const entry of history) {
    const [name, date] = [key(entry.name), dateFromCell(entry.date)];
    if (date && date > (last.get(name) ?? "")) last.set(name, date);
  }
  return prospects.map((prospect) => {
    const from = last.get(key(prospect.name));
    return prospect.suggested && from && FOLLOW_UPS.has(prospect.status) ? { ...prospect, ...nextFor(prospect.status, prospect, from) } : { ...prospect, suggested: false };
  });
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
      suggested: !at("nextStep") && !at("nextDate"),
    });
  });
  second.rows.forEach((cells, index) => {
    const at = (field: HistoryField) => cells[columns.history[field] - 1] ?? "";
    const entry = { row: index + 1, date: at("date"), name: at("name"), what: at("what"), detail: at("detail") };
    if (index === 0 || !(entry.date || entry.name || entry.what || entry.detail)) return;
    next.history = entry.row + 1;
    history.push(entry);
  });
  return { prospects: withNextSteps(prospects, history), history, excel: { columns, next } };
}

/** La hoja de Google: cada pestaña es una especialidad. Las filas sin nombre todavía no son de nadie: se saltan. */
export function readSheet(sheet: ProspectsSheet): ProspectsBook {
  let row = 0;
  const prospects = sheet.tabs.flatMap(({ type, prospects: rows }) =>
    rows
      .filter((values) => values.name)
      .map(
        (values): Prospect => ({
          ...values,
          row: ++row,
          type,
          status: values.status || STATUSES[0],
          nextDate: dateFromCell(values.nextDate ?? ""),
          suggested: !values.nextStep && !values.nextDate,
        }),
      ),
  );
  const history = sheet.history.map((entry, index) => ({ ...entry, row: index }));
  return { prospects: withNextSteps(prospects, history), history, excel: null };
}

/** Los que están más de una vez (en la hoja de Google no se puede impedir): un cambio desde aquí va al primero. */
export function repeatedNames(book: ProspectsBook): string[] {
  const seen = new Set<string>();
  const repeated = book.prospects.filter((prospect) => {
    const name = key(prospect.name);
    if (seen.has(name)) return true;
    seen.add(name);
    return false;
  });
  return [...new Set(repeated.map((prospect) => prospect.name))];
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

/** Las especialidades, con cuántos, de la que más tiene a la que menos. */
export function typesOf(prospects: Prospect[]): { type: string; count: number }[] {
  const types = new Map<string, { type: string; count: number }>();
  for (const { type } of prospects) {
    if (!type) continue;
    const found = types.get(key(type));
    if (found) found.count++;
    else types.set(key(type), { type, count: 1 });
  }
  return [...types.values()].sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));
}

export const isOfType = (prospect: Prospect, type: string | null) => type === null || key(prospect.type) === key(type);

/* ----------------------------------------------------------------------- De una acción a sus cambios -- */

const log = (date: ISODate, name: string, what: string, detail: string): ProspectOp => ({ op: "log", date, name, what, detail });
const set = ({ type, name }: Prospect, values: Extract<ProspectOp, { op: "set" }>["values"]): ProspectOp => ({ op: "set", type, name, values });

/** El negocio como está ahora (otra persona pudo cambiarlo). */
function current(book: ProspectsBook, name: string): Prospect {
  const found = book.prospects.find((prospect) => key(prospect.name) === key(name));
  if (!found) throw new ProspectsError(`«${name}» ya no está en la lista.`);
  return found;
}

export type ProspectEdit = Pick<Prospect, "status" | "nextStep" | "nextDate" | "notes">;

/** Lo distinto de lo que está escrito: un próximo paso que salió solo todavía no lo está. */
function changed(prospect: Prospect, edit: Partial<ProspectEdit>): Partial<ProspectEdit> {
  const written = prospect.suggested ? { ...prospect, nextStep: "", nextDate: null } : prospect;
  return Object.fromEntries((Object.keys(edit) as (keyof ProspectEdit)[]).filter((field) => edit[field] !== written[field]).map((field) => [field, edit[field]]));
}

/** Un contacto: lo anota y pone el estado y lo que sigue. Con un cliente o quien no se interesa, sólo lo anota. */
function contacted(prospect: Prospect, entry: ProspectOp, status: string, followUp: string, today: ISODate): ProspectOp[] {
  if (CLOSED.has(prospect.status)) return [entry];
  const values = changed(prospect, { status, ...nextFor(followUp, prospect, today) });
  return [entry, ...(Object.keys(values).length ? [set(prospect, values)] : [])];
}

/** Sólo los datos distintos. Un cambio de estado también queda en el historial. */
export function editProspect(book: ProspectsBook, name: string, edit: ProspectEdit, today: ISODate): ProspectOp[] {
  const prospect = current(book, name);
  const values = changed(prospect, edit);
  if (Object.keys(values).length === 0) return [];
  return [set(prospect, values), ...(values.status === undefined ? [] : [log(today, prospect.name, "Nota", `Estado: ${prospect.status} → ${edit.status}`)])];
}

/** «Le escribí» con el mensaje; si estaba por contactar, pasa a «Contactado». Sigue volver a escribirle en unos días. */
export function wroteTo(book: ProspectsBook, name: string, message: string, today: ISODate): ProspectOp[] {
  const prospect = current(book, name);
  const status = prospect.status === STATUSES[0] ? STATUSES[1] : prospect.status;
  return contacted(prospect, log(today, prospect.name, WROTE, message.replace(/\s+/g, " ").trim()), status, "Contactado", today);
}

/** Una anotación. Si respondió, toca contestarle, y si estaba sin respuesta, el estado pasa a «Respondió». Una «Nota» no cambia nada más. */
export function noteAbout(book: ProspectsBook, name: string, what: string, detail: string, today: ISODate): ProspectOp[] {
  const prospect = current(book, name);
  const entry = log(today, prospect.name, what, detail.trim());
  if (what === "Nota") return [entry];
  const answered = what === "Respondió" && (prospect.status === STATUSES[0] || prospect.status === STATUSES[1]);
  return contacted(prospect, entry, answered ? "Respondió" : prospect.status, what === "Respondió" ? "Respondió" : "Contactado", today);
}

export type NewProspect = Pick<Prospect, "name" | "type" | "zone" | "phone" | "website" | "notes">;
/** La pestaña de quien no tiene especialidad. */
const NO_TYPE = "Otros";

const addOp = ({ type, name, zone, phone, website, status, nextStep, nextDate, notes }: Omit<Prospect, "row" | "suggested">): ProspectOp => {
  const values: ProspectValues = { name, zone, phone, website, status, nextStep, nextDate, notes };
  return { op: "add", type: type.trim() || NO_TYPE, values };
};

export function addProspect(book: ProspectsBook, input: NewProspect): ProspectOp[] {
  if (book.prospects.some((prospect) => key(prospect.name) === key(input.name))) throw new ProspectsError(`«${input.name}» ya está en la lista.`);
  const trimmed = Object.fromEntries(Object.entries(input).map(([field, value]) => [field, value.trim()])) as NewProspect;
  // Como ya se escribe esa especialidad: «odontologia» no abre otra pestaña.
  const type = typesOf(book.prospects).find((known) => key(known.type) === key(trimmed.type))?.type ?? trimmed.type;
  return [addOp({ ...trimmed, type, status: STATUSES[0], nextStep: "", nextDate: null })];
}

/** Los últimos 9 dígitos: «099 123 4567» y «+593 99 123 4567» son el mismo. */
const phoneKey = (phone: string) => phone.replace(/\D/g, "").slice(-9);

/** Los del Excel que no están en la lista, ni por nombre ni por celular, con su historial. */
export function newFrom(book: ProspectsBook, uploaded: ProspectsBook): { ops: ProspectOp[]; count: number } {
  const names = new Set(book.prospects.map((prospect) => key(prospect.name)));
  const phones = new Set(book.prospects.map((prospect) => phoneKey(prospect.phone)).filter(Boolean));
  const fresh = uploaded.prospects.filter((prospect) => !names.has(key(prospect.name)) && !phones.has(phoneKey(prospect.phone)));
  const added = new Set(fresh.map((prospect) => key(prospect.name)));
  return { ops: opsOf({ ...uploaded, prospects: fresh, history: uploaded.history.filter((entry) => added.has(key(entry.name))) }), count: fresh.length };
}

/** Todo un libro como cambios: para pasarlo a la hoja de Google, o de la hoja a un Excel. */
export function opsOf(book: ProspectsBook): ProspectOp[] {
  return [
    ...book.prospects.map(addOp),
    // Una fecha escrita de otra forma no se pierde: va en el detalle.
    ...book.history.flatMap((entry) => {
      const date = dateFromCell(entry.date);
      if (!entry.name) return [];
      return [log(date ?? "2026-01-01", entry.name, entry.what || "Nota", date || !entry.date ? entry.detail : `(${entry.date}) ${entry.detail}`)];
    }),
  ];
}

/** Los mismos cambios como celdas del Excel, que tiene todo en una hoja con la columna «Tipo». */
export function excelCells(book: ProspectsBook, ops: ProspectOp[]): CellChange[] {
  if (!book.excel) throw new ProspectsError("Los prospectos ya no están en un Excel. Recarga la página.");
  const { columns, next } = book.excel;
  let [freeRow, freeLine] = [next.prospects, next.history];
  const cell = (row: number, field: ProspectField, value: CellValue): CellChange => ({ sheet: PROSPECTS_SHEET, row, column: columns.prospects[field], value });
  const valueOf = (field: string, value: string | null | undefined): CellValue => (field === "nextDate" ? (value ? { date: value } : null) : (value ?? null));
  return ops.flatMap((op) => {
    if (op.op === "set") return Object.entries(op.values).map(([field, value]) => cell(current(book, op.name).row, field as ProspectField, valueOf(field, value)));
    if (op.op === "add") {
      const row = freeRow++;
      return Object.entries({ ...op.values, type: op.type }).map(([field, value]) => cell(row, field as ProspectField, valueOf(field, value)));
    }
    const row = freeLine++;
    const values: Record<HistoryField, CellValue> = { date: { date: op.date }, name: op.name, what: op.what, detail: op.detail };
    return (Object.keys(values) as HistoryField[]).map((field) => ({ sheet: HISTORY_SHEET, row, column: columns.history[field], value: values[field] }));
  });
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
