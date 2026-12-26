import type { SpreadsheetSheet } from "@/features/clients/import/read-spreadsheet";
import { normalizeSearch } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { addDaysISO, getDayOfWeek } from "@/lib/time";
import { toWhatsAppNumber } from "@/lib/whatsapp";
import type { ISODate, ProspectOp, ProspectOptions, ProspectsSheet, ProspectValues } from "@/types";
import { joinNotes, notesWithReason, priorityRank, splitNotes } from "./priority";
import type { CellChange, CellValue } from "./workbook";

/**
 * Los prospectos (specs 075 y 076), sin React: del Excel o de la hoja de Google a la pantalla, y de cada acción a sus cambios
 * (`ProspectOp`). La hoja los recibe así; para el Excel, `excelCells` los pasa a celdas. Los estados, las anotaciones, las
 * prioridades y los mensajes son los que configuró el dueño (`ProspectOptions`, spec 078): van dentro del libro.
 */

export const PROSPECTS_SHEET = "Prospectos";
export const HISTORY_SHEET = "Historial";

/** Con lo que se anota un cambio de estado. */
const STATUS_CHANGE = "Nota";

const statusOf = (options: ProspectOptions, name: string) => options.statuses.find((status) => status.name === name);
/** Ya no hay nada que hacer con él: va al final y su fecha no avisa. Un estado escrito a mano no cierra. */
const isClosed = (options: ProspectOptions, status: string) => statusOf(options, status)?.closed ?? false;
/** Un contacto hace avanzar en el orden de los estados, nunca retroceder. Uno escrito a mano se queda. */
function advance(options: ProspectOptions, from: string, to: string): string {
  const place = (name: string) => options.statuses.findIndex((status) => status.name === name);
  return place(from) >= 0 && place(to) > place(from) ? to : from;
}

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
  /** Está al inicio de las notas de la celda; `notes` va sin ella. */
  priority: string | null;
  notes: string;
  /**
   * El próximo paso y su fecha salieron solos (del estado y del último contacto) y se guardan con el próximo cambio: aquí, lo que
   * hay escrito de verdad. null: se ve lo que está escrito.
   */
  stored: NextStep | null;
}

type NextStep = { nextStep: string; nextDate: ISODate | null };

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
  options: ProspectOptions;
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

/** Dentro de unos días; si cae domingo, el lunes. */
function inDays(from: ISODate, days: number): ISODate {
  const date = addDaysISO(from, days);
  return days > 0 && getDayOfWeek(date) === 0 ? addDaysISO(date, 1) : date;
}

/**
 * Lo que sigue al pasar a un estado, según lo configurado. Lo que escribió alguien no se pisa: sólo se le pone fecha si no tiene o
 * si ya pasó. Con un estado que no lleva próximo paso, lo automático se quita.
 */
export function nextFor(options: ProspectOptions, status: string, before: NextStep, today: ISODate): NextStep {
  const automatic = options.statuses.some(({ followUp }) => followUp?.step === before.nextStep);
  const own = before.nextStep ? !automatic : before.nextDate !== null;
  const known = statusOf(options, status);
  if (!known?.followUp) return own || !known ? before : { nextStep: "", nextDate: null };
  if (own && before.nextDate !== null && before.nextDate >= today) return before;
  return { nextStep: own && before.nextStep ? before.nextStep : known.followUp.step, nextDate: inDays(today, known.followUp.days) };
}

/** Lo escrito, si el próximo paso puede salir solo: no hay ninguno, y la fecha está vacía o se entiende. */
const openStep = (nextStep: string, date: string): NextStep | null => (nextStep || (date && !dateFromCell(date)) ? null : { nextStep, nextDate: dateFromCell(date) });

/**
 * A los ya contactados sin próximo paso (o que otra persona cambió en la hoja) les sale solo, contado desde su última anotación. Una
 * fecha sin próximo paso que no pasa de esa anotación es el día en que se les escribió, no lo que sigue.
 */
function withNextSteps(prospects: Prospect[], history: HistoryEntry[], options: ProspectOptions): Prospect[] {
  const last = new Map<string, ISODate>();
  for (const entry of history) {
    const [name, date] = [key(entry.name), dateFromCell(entry.date)];
    if (date && date > (last.get(name) ?? "")) last.set(name, date);
  }
  return prospects.map((prospect) => {
    const from = last.get(key(prospect.name));
    const open = prospect.stored && from && statusOf(options, prospect.status)?.followUp && (prospect.nextDate === null || prospect.nextDate <= from);
    return open ? { ...prospect, ...nextFor(options, prospect.status, { nextStep: "", nextDate: null }, from) } : { ...prospect, stored: null };
  });
}

/** Lee las dos hojas por los títulos de sus columnas (en cualquier orden, y con columnas de más). */
export function readBook(sheets: SpreadsheetSheet[], options: ProspectOptions): ProspectsBook {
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
      status: at("status") || options.initialStatus,
      nextStep: at("nextStep"),
      nextDate: dateFromCell(at("nextDate")),
      ...splitNotes(at("notes"), options.priorities),
      stored: openStep(at("nextStep"), at("nextDate")),
    });
  });
  second.rows.forEach((cells, index) => {
    const at = (field: HistoryField) => cells[columns.history[field] - 1] ?? "";
    const entry = { row: index + 1, date: at("date"), name: at("name"), what: at("what"), detail: at("detail") };
    if (index === 0 || !(entry.date || entry.name || entry.what || entry.detail)) return;
    next.history = entry.row + 1;
    history.push(entry);
  });
  return { prospects: withNextSteps(prospects, history, options), history, options, excel: { columns, next } };
}

/** La hoja de Google: cada pestaña es una especialidad. Las filas sin nombre todavía no son de nadie: se saltan. */
export function readSheet(sheet: ProspectsSheet, options: ProspectOptions): ProspectsBook {
  let row = 0;
  const prospects = sheet.tabs.flatMap(({ type, prospects: rows }) =>
    rows
      .filter((values) => values.name)
      .map(
        (values): Prospect => ({
          ...values,
          row: ++row,
          type,
          status: values.status || options.initialStatus,
          nextDate: dateFromCell(values.nextDate ?? ""),
          ...splitNotes(values.notes, options.priorities),
          stored: openStep(values.nextStep, values.nextDate ?? ""),
        }),
      ),
  );
  const history = sheet.history.map((entry, index) => ({ ...entry, row: index }));
  return { prospects: withNextSteps(prospects, history, options), history, options, excel: null };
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
export const isDue = (prospect: Prospect, today: ISODate, options: ProspectOptions) => prospect.nextDate !== null && prospect.nextDate <= today && !isClosed(options, prospect.status);

const GROUPS = ["Para hoy", "Más adelante", "Sin próximo paso", "Cerrados"] as const;

/**
 * La lista por partes, sólo las que tienen a alguien: los que tocan, los que tienen fecha, los demás y los cerrados. Dentro de cada
 * una, por fecha, por prioridad y como están en el Excel.
 */
export function groupProspects(prospects: Prospect[], today: ISODate, options: ProspectOptions): { title: (typeof GROUPS)[number]; prospects: Prospect[] }[] {
  const groupOf = (prospect: Prospect) => (isClosed(options, prospect.status) ? 3 : isDue(prospect, today, options) ? 0 : prospect.nextDate ? 1 : 2);
  const dateOf = (prospect: Prospect) => (isClosed(options, prospect.status) ? "" : (prospect.nextDate ?? ""));
  const sorted = [...prospects].sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || priorityRank(a.priority, options.priorities) - priorityRank(b.priority, options.priorities) || a.row - b.row);
  return GROUPS.map((title, index) => ({ title, prospects: sorted.filter((prospect) => groupOf(prospect) === index) })).filter((group) => group.prospects.length > 0);
}

export type ProspectFilter = "all" | "due" | (string & {});

/** Los filtros que tienen a alguien, con cuántos: los estados de la lista primero y los escritos a mano después. */
export function filtersFor(prospects: Prospect[], today: ISODate, options: ProspectOptions): { value: ProspectFilter; label: string; count: number }[] {
  const custom = [...new Set(prospects.map((prospect) => prospect.status))].filter((status) => !statusOf(options, status));
  const states = [...options.statuses.map((status) => status.name), ...custom].map((status) => ({ value: status, label: status, count: prospects.filter((prospect) => prospect.status === status).length }));
  return [
    { value: "all", label: "Todos", count: prospects.length },
    { value: "due", label: "Para hoy", count: prospects.filter((prospect) => isDue(prospect, today, options)).length },
    ...states.filter((state) => state.count > 0),
  ];
}

export function matches(prospect: Prospect, filter: ProspectFilter, search: string, today: ISODate, options: ProspectOptions): boolean {
  if (filter === "due" ? !isDue(prospect, today, options) : filter !== "all" && prospect.status !== filter) return false;
  const term = key(search);
  return !term || [prospect.name, prospect.zone, prospect.type].some((text) => key(text).includes(term)) || hasPhone(prospect, search);
}

/** El número sin el 0 ni el 593: «099 123 4567», «+593 99 123 4567» y «+593 099 123 4567» son el mismo. */
const national = (phone: string) => phone.replace(/\D/g, "").replace(/^(00)?593/, "").replace(/^0/, "");

/** Lo buscado es su celular, entero o una parte (3 números o más), escrito como en el Excel o como sale en WhatsApp. */
function hasPhone(prospect: Prospect, search: string): boolean {
  const digits = search.replace(/\D/g, "").replace(/^00/, "");
  if (digits.length < 3 || !/^[\d\s()+./-]+$/.test(search.trim())) return false;
  return prospect.phone.split(/[/,;|]/).some((phone) => {
    const number = national(phone);
    return number !== "" && [`0${number}`, `593${number}`, `5930${number}`].some((written) => written.includes(digits));
  });
}

/** Como sale en WhatsApp («+593 99 123 4567»), para buscarlo ahí. Lo que no es un solo número, tal cual. */
export function phoneInWhatsApp(phone: string): string {
  const number = toWhatsAppNumber(phone, DEFAULT_TIMEZONE);
  if (!number || number.length > 15) return phone.trim();
  return `+${number.replace(/^593(\d{2})(\d{3})(\d{4})$/, "593 $1 $2 $3")}`;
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
const set = ({ type, name }: Prospect, values: WrittenValues): ProspectOp => ({ op: "set", type, name, values });

/** El negocio como está ahora (otra persona pudo cambiarlo). */
function current(book: ProspectsBook, name: string): Prospect {
  const found = book.prospects.find((prospect) => key(prospect.name) === key(name));
  if (!found) throw new ProspectsError(`«${name}» ya no está en la lista.`);
  return found;
}

export type ProspectEdit = Pick<Prospect, "status" | "nextStep" | "nextDate" | "priority" | "notes">;
type WrittenValues = Extract<ProspectOp, { op: "set" }>["values"];

/** Lo distinto de lo que está escrito: un próximo paso que salió solo todavía no lo está. */
function changed({ options }: ProspectsBook, prospect: Prospect, { priority = prospect.priority, notes = prospect.notes, ...edit }: Partial<ProspectEdit>): WrittenValues {
  const written = { ...prospect, ...prospect.stored, notes: joinNotes(prospect.priority, prospect.notes, options.priorities) };
  const next: WrittenValues = { ...edit, notes: joinNotes(priority, notes, options.priorities) };
  return Object.fromEntries((Object.keys(next) as (keyof WrittenValues)[]).filter((field) => next[field] !== written[field]).map((field) => [field, next[field]]));
}

/** Un contacto: lo anota, avanza al estado `to` y pone lo que sigue. Con uno cerrado, sólo lo anota. */
function contacted(book: ProspectsBook, prospect: Prospect, entry: ProspectOp, to: string, today: ISODate): ProspectOp[] {
  if (isClosed(book.options, prospect.status)) return [entry];
  const values = changed(book, prospect, { status: advance(book.options, prospect.status, to), ...nextFor(book.options, to, prospect, today) });
  return [entry, ...(Object.keys(values).length ? [set(prospect, values)] : [])];
}

/** Sólo los datos distintos. Un cambio de estado también queda en el historial. */
export function editProspect(book: ProspectsBook, name: string, edit: ProspectEdit, today: ISODate): ProspectOp[] {
  const prospect = current(book, name);
  const values = changed(book, prospect, edit);
  if (Object.keys(values).length === 0) return [];
  return [set(prospect, values), ...(values.status === undefined ? [] : [log(today, prospect.name, STATUS_CHANGE, `Estado: ${prospect.status} → ${edit.status}`)])];
}

/** Le escribió: queda anotado con el mensaje, y avanza al estado configurado para eso. */
export function wroteTo(book: ProspectsBook, name: string, message: string, today: ISODate): ProspectOp[] {
  const prospect = current(book, name);
  const { wrote } = book.options;
  return contacted(book, prospect, log(today, prospect.name, wrote.name, message.replace(/\s+/g, " ").trim()), wrote.status, today);
}

/** Una anotación: avanza al estado configurado para ella; sin ninguno, no cambia nada más. */
export function noteAbout(book: ProspectsBook, name: string, what: string, detail: string, today: ISODate): ProspectOp[] {
  const prospect = current(book, name);
  const entry = log(today, prospect.name, what, detail.trim());
  const to = book.options.noteKinds.find((kind) => kind.name === what)?.status;
  return to ? contacted(book, prospect, entry, to, today) : [entry];
}

export type NewProspect = Pick<Prospect, "name" | "type" | "zone" | "phone" | "website" | "priority" | "notes">;
/** La pestaña de quien no tiene especialidad. */
const NO_TYPE = "Otros";

const addOp = ({ options }: ProspectsBook, { type, name, zone, phone, website, status, nextStep, nextDate, priority, notes }: Omit<Prospect, "row" | "stored">): ProspectOp => {
  const values: ProspectValues = { name, zone, phone, website, status, nextStep, nextDate, notes: joinNotes(priority, notes, options.priorities) };
  return { op: "add", type: type.trim() || NO_TYPE, values };
};

export function addProspect(book: ProspectsBook, input: NewProspect): ProspectOp[] {
  if (book.prospects.some((prospect) => key(prospect.name) === key(input.name))) throw new ProspectsError(`«${input.name}» ya está en la lista.`);
  const trimmed = Object.fromEntries(Object.entries(input).map(([field, value]) => [field, value?.trim() ?? null])) as NewProspect;
  // Como ya se escribe esa especialidad: «odontologia» no abre otra pestaña.
  const type = typesOf(book.prospects).find((known) => key(known.type) === key(trimmed.type))?.type ?? trimmed.type;
  return [addOp(book, { ...trimmed, type, status: book.options.initialStatus, nextStep: "", nextDate: null })];
}

/** Los últimos 9 dígitos: «099 123 4567» y «+593 99 123 4567» son el mismo. */
const phoneKey = (phone: string) => phone.replace(/\D/g, "").slice(-9);

/**
 * Los del Excel que no están en la lista, ni por nombre ni por celular, con su historial (`count`). A los que ya están y no tienen
 * prioridad se les pone la del Excel (`prioritized`): su nota se conserva y lo demás no se toca.
 */
export function newFrom(book: ProspectsBook, uploaded: ProspectsBook): { ops: ProspectOp[]; count: number; prioritized: number } {
  const names = new Set(book.prospects.map((prospect) => key(prospect.name)));
  const phones = new Set(book.prospects.map((prospect) => phoneKey(prospect.phone)).filter(Boolean));
  const fresh = uploaded.prospects.filter((prospect) => !names.has(key(prospect.name)) && !phones.has(phoneKey(prospect.phone)));
  const added = new Set(fresh.map((prospect) => key(prospect.name)));
  const ranked = uploaded.prospects.filter((prospect) => prospect.priority);
  const byName = new Map(ranked.map((prospect) => [key(prospect.name), prospect]));
  const byPhone = new Map(ranked.filter((prospect) => phoneKey(prospect.phone)).map((prospect) => [phoneKey(prospect.phone), prospect]));
  const seen = new Set<string>();
  const priorities = book.prospects.flatMap((prospect) => {
    const name = key(prospect.name);
    const found = prospect.priority || seen.has(name) ? undefined : (byName.get(name) ?? byPhone.get(phoneKey(prospect.phone)));
    seen.add(name);
    return found ? [set(prospect, { notes: joinNotes(found.priority, notesWithReason(prospect.notes, found.notes), book.options.priorities) })] : [];
  });
  const ops = opsOf({ ...uploaded, prospects: fresh, history: uploaded.history.filter((entry) => added.has(key(entry.name))) });
  return { ops: [...ops, ...priorities], count: fresh.length, prioritized: priorities.length };
}

/** Todo un libro como cambios: para pasarlo a la hoja de Google, o de la hoja a un Excel. */
export function opsOf(book: ProspectsBook): ProspectOp[] {
  return [
    ...book.prospects.map((prospect) => addOp(book, prospect)),
    // Una fecha escrita de otra forma no se pierde: va en el detalle.
    ...book.history.flatMap((entry) => {
      const date = dateFromCell(entry.date);
      if (!entry.name) return [];
      return [log(date ?? "2026-01-01", entry.name, entry.what || STATUS_CHANGE, date || !entry.date ? entry.detail : `(${entry.date}) ${entry.detail}`)];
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

/** La lista con unos cambios que la hoja de Google todavía no contesta: para verlos al momento. */
export function applyOps(book: ProspectsBook, ops: ProspectOp[]): ProspectsBook {
  const prospects = [...book.prospects];
  const history = [...book.history];
  const touched = new Set<number>();
  const find = (name: string, type?: string) => {
    const exact = prospects.findIndex((prospect) => key(prospect.name) === key(name) && (type === undefined || key(prospect.type) === key(type)));
    return exact >= 0 || type === undefined ? exact : prospects.findIndex((prospect) => key(prospect.name) === key(name));
  };
  const nextRow = (rows: { row: number }[]) => rows.reduce((last, { row }) => Math.max(last, row), 0) + 1;
  // Como están escritos, sin el próximo paso que sale solo: al final se vuelve a calcular.
  const written = (at: number) => {
    if (!touched.has(at)) prospects[at] = { ...prospects[at], ...prospects[at].stored };
    touched.add(at);
    return prospects[at];
  };
  for (const op of ops) {
    if (op.op === "log") {
      const [year, month, day] = op.date.split("-");
      history.push({ row: nextRow(history), date: `${day}/${month}/${year}`, name: op.name, what: op.what, detail: op.detail });
      const at = find(op.name);
      if (at >= 0) written(at);
    } else if (op.op === "set") {
      const at = find(op.name, op.type);
      if (at < 0) continue;
      const { notes, ...values } = op.values;
      const next = { ...written(at), ...values, ...(notes === undefined ? {} : splitNotes(notes, book.options.priorities)) };
      const steps = "status" in values || "nextStep" in values || "nextDate" in values;
      prospects[at] = steps ? { ...next, stored: openStep(next.nextStep, next.nextDate ?? "") } : next;
    } else if (find(op.values.name) < 0) {
      const { notes, ...values } = op.values;
      touched.add(prospects.length);
      prospects.push({ ...values, ...splitNotes(notes, book.options.priorities), row: nextRow(prospects), type: op.type, stored: openStep(values.nextStep, values.nextDate ?? "") });
    }
  }
  return { ...book, prospects: prospects.map((prospect, at) => (touched.has(at) ? withNextSteps([prospect], history, book.options)[0] : prospect)), history };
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

/**
 * El primer mensaje para su especialidad, como lo escribió el dueño en la configuración. A «Dra. Ana Pérez, odontóloga» se le saluda
 * sin la especialidad. Se puede cambiar antes de abrir WhatsApp.
 */
export function firstMessage({ messages }: ProspectOptions, prospect: Prospect, sender: string): string {
  const type = key(prospect.type);
  const chosen = messages.find(({ words }) => words.some((word) => type.includes(key(word)))) ?? messages.find(({ words }) => words.length === 0);
  return personalize(chosen?.text ?? "", prospect, sender);
}

function personalize(text: string, prospect: Prospect, sender: string): string {
  const values: Record<string, string> = { "{nombre}": prospect.name.split(",")[0].trim(), "{remitente}": sender };
  return text.replace(/\{(?:nombre|remitente)\}/g, (mark) => values[mark]);
}

/** Al retomar, se ofrece el primer texto de su estado que no figura en el historial de ese negocio. */
export function contactDraft(book: ProspectsBook, prospect: Prospect, sender: string, today: ISODate) {
  const { options } = book;
  const status = statusOf(options, prospect.status);
  const sent = historyOf(book, prospect.name).filter((item) => key(item.what) === key(options.wrote.name));
  const previous = sent[0];
  const manual = { label: "Mensaje personalizado", text: "", previous, choices: [] as string[] };
  if (status?.closed) return manual;
  if (!previous && prospect.status === options.initialStatus) {
    return { label: "Primer contacto", text: firstMessage(options, prospect, sender), previous, choices: [] };
  }

  // También sirve si la hoja conserva el estado inicial a pesar de un contacto registrado.
  const fallback = statusOf(options, options.wrote.status);
  const templates = !status || prospect.status === options.initialStatus ? fallback?.followUpMessages : status.followUpMessages;
  // Al guardar en la hoja, los saltos de línea se convierten en espacios.
  const comparable = (text: string) => key(text.replace(/\s+/g, " "));
  const used = new Set(sent.map((item) => comparable(item.detail)));
  const choices = (templates ?? []).map((template) => personalize(template, prospect, sender)).filter((message) => !used.has(comparable(message)));
  const [text] = choices;
  if (!text) return manual;
  const label = prospect.nextDate === today ? "Seguimiento de hoy" : isDue(prospect, today, options) ? "Seguimiento pendiente" : "Seguimiento";
  return { label, text, previous, choices };
}
