import { addDaysISO, daysBetween } from "@/lib/time";
import type { BusinessPatients, ISODate, PatientsDay } from "@/types";

/**
 * Las cuentas del «Pulso» (spec 085), sin React, para que las compruebe `npm run check:analytics-patients`: cómo crece cada cifra, día por
 * día, y cuánto pone cada negocio.
 */

export type PulseMetric = "revenue" | "registered" | "completed" | "online";

/** Dónde va cada cifra en `PatientsDay`. */
const COLUMN: Record<PulseMetric, 1 | 2 | 3 | 4> = { registered: 1, completed: 2, revenue: 3, online: 4 };

const cents = (value: number) => Math.round(value * 100) / 100;
const addOf = (days: PatientsDay[], metric: PulseMetric) => cents(days.reduce((sum, day) => sum + day[COLUMN[metric]], 0));

/** Los negocios cuya cifra se puede sumar: lo ganado, sólo en una moneda. */
const summed = (businesses: BusinessPatients[], metric: PulseMetric, currency: string) =>
  metric === "revenue" ? businesses.filter((business) => business.currency === currency) : businesses;

/** Los registrados al terminar el periodo: en un mes, los que había entonces; si no, los de hoy. */
function registeredAtEnd(business: BusinessPatients, period: string): number {
  return business.months.find((row) => row.month === period)?.totalRegistered ?? business.registered;
}

/** Con cuánto termina la cifra. Los registrados son todos los que hay; lo demás, lo del periodo. */
export function pulseTotal(businesses: BusinessPatients[], metric: PulseMetric, period: string, currency: string): number {
  return cents(
    summed(businesses, metric, currency).reduce(
      (sum, business) => sum + (metric === "registered" ? registeredAtEnd(business, period) : addOf(business.days, metric)),
      0,
    ),
  );
}

export interface PulsePoint {
  day: ISODate;
  /** Lo acumulado hasta ese día. */
  value: number;
  /** Lo que sumó ese día. */
  added: number;
}

/**
 * La línea: lo acumulado cada día de [from, to). Termina en `pulseTotal`: lo de hoy (sólo registros) va en el último día, y los registrados
 * empiezan con los que ya había. Sin días (el día 1 de un mes), vacía.
 */
export function pulseLine(businesses: BusinessPatients[], metric: PulseMetric, range: { from: ISODate; to: ISODate }, period: string, currency: string): PulsePoint[] {
  const length = Math.max(0, daysBetween(range.from, range.to));
  if (length === 0) return [];
  const added = new Array<number>(length).fill(0);
  for (const business of summed(businesses, metric, currency)) {
    for (const day of business.days) {
      const index = Math.min(length - 1, daysBetween(range.from, day[0]));
      if (index >= 0) added[index] += day[COLUMN[metric]];
    }
  }
  let value = metric === "registered" ? pulseTotal(businesses, metric, period, currency) - added.reduce((sum, item) => sum + item, 0) : 0;
  return added.map((item, index) => {
    value = cents(value + item);
    return { day: addDaysISO(range.from, index), value, added: cents(item) };
  });
}

export interface PulseShare {
  /** null: «Otros», los que no caben. */
  id: string | null;
  name: string;
  value: number;
  share: number;
}

/** Cuánto pone cada negocio, de más a menos; los que no ponen nada no salen y, pasado `max`, van en «Otros». */
export function pulseShares(businesses: BusinessPatients[], metric: PulseMetric, period: string, currency: string, max = 5): PulseShare[] {
  const rows = summed(businesses, metric, currency)
    .map((business) => ({ id: business.id as string | null, name: business.name, value: pulseTotal([business], metric, period, currency) }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "es"));
  const all = rows.reduce((sum, row) => sum + row.value, 0);
  const shown = rows.length <= max + 1 ? rows : [...rows.slice(0, max), { id: null, name: "Otros", value: cents(rows.slice(max).reduce((sum, row) => sum + row.value, 0)) }];
  return shown.map((row) => ({ ...row, share: row.value / all }));
}
