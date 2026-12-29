import { formatDate, plural } from "@/lib/format";
import { dateFromCell, isClosed, key, statusOf, type Prospect, type ProspectsList } from "@/lib/prospects";
import { addDaysISO, getDayOfWeek } from "@/lib/time";
import type { ISODate, ProspectOptions } from "@/types";
import type { ChartColumn } from "../columns-chart";

/**
 * Las gráficas de los prospectos (spec 081), sin React: salen de la hoja o del Excel, con su historial, y de lo que configuró el dueño.
 * Nada se guarda. Uno repetido en la hoja cuenta una vez, como en la lista del día.
 */

const WEEKS = 6;
/** Con menos mensajes, un porcentaje no dice nada. */
export const MIN_WROTE = 5;
const TYPES_SHOWN = 4;

/**
 * Si llegar a un estado significa que respondió. Lo elige el dueño en «Configurar»; mientras no lo haga, los que van después de «al
 * escribirle» y no empiezan por «No».
 */
export function countsAsReply(options: ProspectOptions, name: string): boolean {
  const status = statusOf(options, name);
  if (!status) return false;
  const place = (wanted: string) => options.statuses.findIndex((item) => item.name === wanted);
  return status.replied ?? (place(name) > place(options.wrote.status) && !/^no\b/.test(key(name)));
}

interface Contact {
  prospect: Prospect;
  /** Le escribieron alguna vez, o ya no está en el estado con el que entra. */
  wrote: boolean;
  replied: boolean;
  /** Los días en que le escribieron. */
  days: ISODate[];
}

function contacts({ prospects, history, options }: ProspectsList): Contact[] {
  const wroteName = key(options.wrote.name);
  const replies = new Set(options.noteKinds.filter((kind) => kind.status !== null && countsAsReply(options, kind.status)).map((kind) => key(kind.name)));
  const days = new Map<string, ISODate[]>();
  const answered = new Set<string>();
  for (const entry of history) {
    const name = key(entry.name);
    const date = dateFromCell(entry.date);
    if (key(entry.what) === wroteName) days.set(name, [...(days.get(name) ?? []), ...(date ? [date] : [])]);
    else if (replies.has(key(entry.what))) answered.add(name);
  }
  const seen = new Set<string>();
  return prospects.flatMap((prospect) => {
    const name = key(prospect.name);
    if (seen.has(name)) return [];
    seen.add(name);
    const replied = answered.has(name) || countsAsReply(options, prospect.status);
    return [{ prospect, wrote: replied || days.has(name) || prospect.status !== options.initialStatus, replied, days: days.get(name) ?? [] }];
  });
}

export interface StatusCount {
  name: string;
  count: number;
  /** Cerrado sin ser una venta («No le interesa»): va aparte, en gris. */
  lost: boolean;
}

export interface ReplyRate {
  wrote: number;
  replied: number;
  /** De 0 a 100; null con menos de MIN_WROTE. */
  percent: number | null;
}

const rateOf = (rows: Contact[]): ReplyRate => {
  const wrote = rows.filter((row) => row.wrote).length;
  const replied = rows.filter((row) => row.replied).length;
  return { wrote, replied, percent: wrote >= MIN_WROTE ? Math.round((replied / wrote) * 100) : null };
};

/** Lunes a domingo: el lunes de la semana de un día. */
const mondayOf = (date: ISODate) => addDaysISO(date, -((getDayOfWeek(date) + 6) % 7));

export interface ProspectFigures {
  /** Los estados configurados que tienen a alguien, en su orden, y al final los cerrados sin venta. */
  statuses: StatusCount[];
  replies: ReplyRate;
  /** Los negocios a los que se escribió en cada una de las seis últimas semanas y, de ellos, cuántos han respondido. */
  weeks: ChartColumn[];
  /** Las especialidades con MIN_WROTE o más, de la que más responde a la que menos. */
  types: { type: string; percent: number; wrote: number; replied: number }[];
}

export function prospectFigures(list: ProspectsList, today: ISODate): ProspectFigures {
  const { options } = list;
  const all = contacts(list);
  const statuses = options.statuses
    .map(({ name, highlighted }) => ({ name, count: all.filter(({ prospect }) => prospect.status === name).length, lost: isClosed(options, name) && !highlighted }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => Number(a.lost) - Number(b.lost));

  const thisWeek = mondayOf(today);
  const weeks = Array.from({ length: WEEKS }, (_, index) => {
    const from = addDaysISO(thisWeek, (index + 1 - WEEKS) * 7);
    const to = addDaysISO(from, 6);
    const written = all.filter(({ days }) => days.some((day) => day >= from && day <= to));
    const part = written.filter(({ replied }) => replied).length;
    const current = from === thisWeek;
    return {
      key: from,
      label: current ? "esta" : formatDate(from, "d MMM").replace(".", ""),
      shortLabel: current ? "esta" : formatDate(from, "d/M"),
      value: written.length,
      text: String(written.length),
      spoken: `${current ? "Esta semana" : `Semana del ${formatDate(from, "d 'de' MMMM")}`}: ${plural(written.length, "negocio", "negocios")}, ${part} ${part === 1 ? "respondió" : "respondieron"}`,
      part,
    };
  });

  const groups = new Map<string, Contact[]>();
  for (const contact of all) {
    const type = key(contact.prospect.type);
    if (type) groups.set(type, [...(groups.get(type) ?? []), contact]);
  }
  const types = [...groups.values()]
    .flatMap((rows) => {
      const { wrote, replied, percent } = rateOf(rows);
      return percent === null ? [] : [{ type: rows[0].prospect.type, percent, wrote, replied }];
    })
    .sort((a, b) => b.percent - a.percent || b.wrote - a.wrote)
    .slice(0, TYPES_SHOWN);

  return { statuses, replies: rateOf(all), weeks, types };
}
