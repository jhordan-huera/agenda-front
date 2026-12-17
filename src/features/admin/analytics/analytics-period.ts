import { formatShortDate } from "@/lib/format";
import { addDaysISO } from "@/lib/time";
import type { AnalyticsMonth, AnalyticsPeriod, AnalyticsSnapshot, CategoryAnalytics, DayOfWeek, ISODate } from "@/types";

/**
 * El periodo de la analítica (spec 057): 30 o 90 días, o un mes del calendario. Sin React, para que lo compruebe
 * `npm run check:analytics-months`: la dirección (`?dias=` o `?mes=`), los nombres de los meses, la frase de cada
 * periodo, las partes de un pastel y la demanda de un tipo o de todos.
 */

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const SHORT_MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const monthIndex = (month: AnalyticsMonth) => Number(month.slice(5, 7)) - 1;
const yearOf = (month: AnalyticsMonth) => month.slice(0, 4);
const monthOf = (iso: ISODate): AnalyticsMonth => iso.slice(0, 7);

/** «AAAA-MM» bien escrito (del 01 al 12). */
export const isMonth = (value: string | null | undefined): value is AnalyticsMonth => !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

/** El periodo de la dirección: `?mes=AAAA-MM` (si está, gana), `?dias=90` o, si no, 30 días. */
export function periodFromParams(params: URLSearchParams): AnalyticsPeriod {
  const month = params.get("mes");
  if (isMonth(month)) return { month };
  return { days: params.get("dias") === "90" ? 90 : 30 };
}

/** La dirección con ese periodo: pone `mes` o `dias` y quita el otro. Lo demás (la pestaña) queda igual. */
export function periodParams(current: URLSearchParams, period: AnalyticsPeriod): URLSearchParams {
  const next = new URLSearchParams(current);
  if ("month" in period) {
    next.set("mes", period.month);
    next.delete("dias");
  } else {
    next.set("dias", String(period.days));
    next.delete("mes");
  }
  return next;
}

/** El valor del periodo en los controles: «30», «90» o «2026-11». */
export const periodKey = (period: AnalyticsPeriod) => ("month" in period ? period.month : String(period.days));

/** «Noviembre 2026». */
export const monthLabel = (month: AnalyticsMonth) => `${capitalize(MONTHS[monthIndex(month)])} ${yearOf(month)}`;

/** «nov» (con `year`, «nov 2026»): el eje de las gráficas. */
export const shortMonth = (month: AnalyticsMonth, year = false) => `${SHORT_MONTHS[monthIndex(month)]}${year ? ` ${yearOf(month)}` : ""}`;

/** «noviembre», o «noviembre de 2025» si no es del año de `reference`. */
const monthInSentence = (month: AnalyticsMonth, reference: AnalyticsMonth) =>
  `${MONTHS[monthIndex(month)]}${yearOf(month) === yearOf(reference) ? "" : ` de ${yearOf(month)}`}`;

/** «1 al 6 de diciembre» o «1 de diciembre» (un día): [desde, hasta) dentro de un mes. */
function daysOfMonth(from: ISODate, to: ISODate, reference: AnalyticsMonth): string {
  const last = addDaysISO(to, -1);
  const first = Number(from.slice(8, 10));
  const end = Number(last.slice(8, 10));
  const name = monthInSentence(monthOf(from), reference);
  return first === end ? `${first} de ${name}` : `${first} al ${end} de ${name}`;
}

export type PeriodSnapshot = Pick<AnalyticsSnapshot, "from" | "to" | "periodDays" | "month">;

/**
 * La frase del periodo, arriba de la página:
 * - un mes cerrado: «Noviembre 2026, frente a octubre»;
 * - el mes en curso: «Del 1 al 6 de diciembre, frente al 1 al 6 de noviembre» (o «… frente a febrero completo», si el
 *   anterior es más corto);
 * - 30 o 90 días: «Del lun 9 nov al lun 8 dic, frente a los 30 días anteriores».
 */
export function periodLabel(snapshot: PeriodSnapshot): string {
  const month = snapshot.month;
  if (!month) {
    return `Del ${formatShortDate(snapshot.from)} al ${formatShortDate(addDaysISO(snapshot.to, -1))}, frente a los ${snapshot.periodDays} días anteriores`;
  }
  const previous = monthOf(month.previousFrom);
  if (!month.partial) return `${monthLabel(month.month)}, frente a ${monthInSentence(previous, month.month)}`;
  const current = daysOfMonth(snapshot.from, snapshot.to, month.month);
  const start = `${current.includes(" al ") ? "Del" : "El"} ${current}`;
  if (month.previousTo === snapshot.from) return `${start}, frente a ${monthInSentence(previous, month.month)} completo`;
  return `${start}, frente al ${daysOfMonth(month.previousFrom, month.previousTo, month.month)}`;
}

/** El periodo dentro de una frase de «Uso y valor»: «en noviembre de 2026», «del 1 al 6 de diciembre» o «en los últimos 30 días». */
export function salesPeriod(snapshot: PeriodSnapshot): string {
  const month = snapshot.month;
  if (!month) return `en los últimos ${snapshot.periodDays} días`;
  if (!month.partial) return `en ${MONTHS[monthIndex(month.month)]} de ${yearOf(month.month)}`;
  const days = daysOfMonth(snapshot.from, snapshot.to, month.month);
  return days.includes(" al ") ? `del ${days}` : `el ${days}`;
}

export interface PieSlice {
  key: string;
  label: string;
  value: number;
  /** La parte «Otros», que junta las más chicas. */
  other?: true;
}

/**
 * Las partes de un pastel: sin las de cero, de mayor a menor, y como mucho `max` con nombre más «Otros» con lo
 * demás. Si sobra una sola, va con su nombre (un «Otros» de una parte no dice nada).
 */
export function pieSlices(items: PieSlice[], max = 5): PieSlice[] {
  const sorted = items.filter((item) => item.value > 0).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, "es"));
  if (sorted.length <= max + 1) return sorted;
  const rest = sorted.slice(max);
  return [...sorted.slice(0, max), { key: "otros", label: "Otros", value: rest.reduce((total, item) => total + item.value, 0), other: true }];
}

/** De lunes a domingo, como se lee una semana aquí. */
export const WEEK_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

export interface Demand {
  days: { day: DayOfWeek; appointments: number }[];
  hours: { hour: number; appointments: number }[];
}

/**
 * La demanda de un tipo (`id`; null en «Sin tipo») o, con `"all"`, de todos juntos: las citas de cada día, de lunes
 * a domingo, y de cada hora, desde la primera hasta la última con citas (las de en medio en cero, para que las barras
 * no salten). null si la foto es de antes de la spec 057 (no trae la demanda entera).
 */
export function demandOf(categories: Pick<CategoryAnalytics, "id" | "demand">[], id: string | null | "all"): Demand | null {
  const chosen = id === "all" ? categories : categories.filter((category) => category.id === id);
  if (chosen.length === 0 || chosen.some((category) => !category.demand)) return null;
  const days = new Map<number, number>();
  const hours = new Map<number, number>();
  for (const category of chosen) {
    for (const item of category.demand!.days) days.set(item.day, (days.get(item.day) ?? 0) + item.appointments);
    for (const item of category.demand!.hours) hours.set(item.hour, (hours.get(item.hour) ?? 0) + item.appointments);
  }
  const used = [...hours.keys()].filter((hour) => (hours.get(hour) ?? 0) > 0);
  const first = Math.min(...used);
  const last = Math.max(...used);
  return {
    days: WEEK_ORDER.map((day) => ({ day, appointments: days.get(day) ?? 0 })),
    hours: used.length === 0 ? [] : Array.from({ length: last - first + 1 }, (_, index) => ({ hour: first + index, appointments: hours.get(first + index) ?? 0 })),
  };
}
