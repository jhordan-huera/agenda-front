import { formatDate } from "@/lib/format";
import { addDaysISO } from "@/lib/time";
import type { AnalyticsDays, AnalyticsSnapshot, GrowthPair, ISODate } from "@/types";

/**
 * Los días de la analítica (spec 081), sin React: vienen en cada negocio de la foto y aquí se suman, sólo los activos, como las demás
 * cifras. Una foto de antes no los trae: null.
 */

type Snapshot = Pick<AnalyticsSnapshot, "businesses">;
type Side = "current" | "previous";
const FIELDS = ["appointments", "online", "completed", "noShow", "revenue"] as const satisfies (keyof AnalyticsDays)[];

const add = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

/** La suma de los negocios activos, día por día. */
export function daysOf({ businesses }: Snapshot): Record<Side, AnalyticsDays> | null {
  const active = businesses.filter(({ status }) => status === "active");
  if (active.length === 0 || active.some(({ daily }) => !daily)) return null;
  const side = (which: Side): AnalyticsDays => {
    const own = active.map(({ daily }) => daily![which]);
    // Cerca de la medianoche, un negocio de otra zona puede tener un día más.
    const length = Math.max(...own.map((days) => days.appointments.length));
    return Object.fromEntries(FIELDS.map((field) => [field, Array.from({ length }, (_, day) => add(own.map((days) => days[field][day] ?? 0)))])) as unknown as AnalyticsDays;
  };
  return { current: side("current"), previous: side("previous") };
}

export interface DayRow {
  date: ISODate;
  /** «29 nov» */
  label: string;
  current: number;
  /** El mismo día del periodo anterior; null si fue más corto. */
  previous: number | null;
}

export type DayMetric = "appointments" | "revenue";

/** Cada día con el del periodo anterior, para la tarjeta grande. */
export const dayRows = (days: Record<Side, AnalyticsDays>, metric: DayMetric, from: ISODate): DayRow[] =>
  days.current[metric].map((current, index) => {
    const date = addDaysISO(from, index);
    return { date, label: formatDate(date, "d MMM").replace(".", ""), current, previous: days.previous[metric][index] ?? null };
  });

export const pairOf = (days: Record<Side, AnalyticsDays>, field: keyof AnalyticsDays): GrowthPair => ({
  current: Math.round(add(days.current[field])),
  previous: Math.round(add(days.previous[field])),
});

/** Lo que resume los días: el promedio y el de más. */
export function dayPeak(rows: DayRow[]): { average: number; peak: DayRow | null } {
  const peak = rows.reduce<DayRow | null>((top, row) => (row.current > (top?.current ?? 0) ? row : top), null);
  return { average: rows.length ? add(rows.map((row) => row.current)) / rows.length : 0, peak };
}

/** Los puntos de una mini gráfica. */
const TREND_POINTS = 10;
const slotsOf = (length: number) => {
  const size = Math.max(1, Math.ceil(length / TREND_POINTS));
  // Desde el final: el último tramo siempre está entero.
  return Array.from({ length: Math.ceil(length / size) }, (_, index, all = Math.ceil(length / size)) => [Math.max(0, length - (all - index) * size), length - (all - index - 1) * size] as const);
};

/** La forma de una cifra en el periodo, en pocos tramos. */
export const trend = (values: number[]) => slotsOf(values.length).map(([from, to]) => add(values.slice(from, to)));

/** La de una tasa (`part` de `whole`): un tramo sin datos repite la anterior. */
export function rateTrend(part: number[], whole: number[]): number[] {
  let last = 0;
  return slotsOf(whole.length).map(([from, to]) => {
    const total = add(whole.slice(from, to));
    if (total > 0) last = add(part.slice(from, to)) / total;
    return last;
  });
}

export type RateMetric = "online" | "noShow";
const wholeOf = (days: AnalyticsDays, metric: RateMetric) => (metric === "online" ? days.appointments : days.completed.map((value, day) => value + days.noShow[day]));

/** Una tasa: su forma y cuántos puntos cambió frente al periodo anterior (null sin citas con qué compararla). */
export function rateChange(days: Record<Side, AnalyticsDays>, metric: RateMetric): { trend: number[]; points: number | null } {
  const rate = (side: Side) => {
    const whole = add(wholeOf(days[side], metric));
    return whole > 0 ? Math.round((add(days[side][metric]) / whole) * 100) : null;
  };
  const [current, previous] = [rate("current"), rate("previous")];
  return { trend: rateTrend(days.current[metric], wholeOf(days.current, metric)), points: current === null || previous === null ? null : current - previous };
}
