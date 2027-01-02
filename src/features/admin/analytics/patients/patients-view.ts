import { DEFAULT_CURRENCY } from "@/lib/constants/app";
import type { AnalyticsMonth, BusinessPatients, DayOfWeek, PatientsFigures, PatientsMonth } from "@/types";

/**
 * Las cuentas de «Pacientes e ingresos» (spec 084), sin React, para que las compruebe `npm run check:analytics-patients`: la suma de
 * varios negocios, los promedios, los pasos del embudo y los servicios. Un paciente de dos negocios cuenta en cada uno: son dos fichas.
 */

/** Las gráficas por mes llegan hasta aquí: un año. */
export const MONTHS_SHOWN = 12;
/** Servicios con nombre; los demás se juntan en «Otros». */
const SERVICES_SHOWN = 6;

export interface PatientsSummary extends PatientsFigures {
  totalRegistered: number;
  upcoming: number;
  months: PatientsMonth[];
  /** La moneda de los ingresos; los negocios en otra no se suman. */
  currency: string;
  otherCurrency: number;
  /** Lo ganado entre las citas atendidas de los negocios que se suman; null sin ninguna. */
  average: number | null;
}

const EMPTY: PatientsFigures = {
  registered: 0,
  attended: 0,
  returned: 0,
  visits: [0, 0, 0, 0],
  booked: 0,
  online: 0,
  completed: 0,
  noShow: 0,
  cancelled: 0,
  revenue: 0,
  services: [],
  demand: [],
};

const cents = (value: number) => Math.round(value * 100) / 100;
const total = <T,>(items: T[], pick: (item: T) => number) => cents(items.reduce((sum, item) => sum + pick(item), 0));
/** Una parte de un total, de 0 a 1; null si no hay total. */
export const share = (part: number, whole: number) => (whole > 0 ? part / whole : null);
/** Lo ganado por cita atendida; null sin citas. */
export const averageOf = ({ revenue, completed }: { revenue: number; completed: number }) => (completed > 0 ? cents(revenue / completed) : null);

/** La moneda en que se suma: la de todos, si es una sola; si hay varias, la de la plataforma (o la primera que haya). */
function currencyOf(businesses: BusinessPatients[]): string {
  const all = [...new Set(businesses.map((business) => business.currency))];
  return all.length === 1 || !all.includes(DEFAULT_CURRENCY) ? (all[0] ?? DEFAULT_CURRENCY) : DEFAULT_CURRENCY;
}

/** Uno o varios negocios, sumados. */
export function summarize(businesses: BusinessPatients[]): PatientsSummary {
  const currency = currencyOf(businesses);
  const counted = businesses.filter((business) => business.currency === currency);
  const all = businesses.map((business) => business.figures ?? EMPTY);
  const money = counted.map((business) => business.figures ?? EMPTY);

  const months = new Map<AnalyticsMonth, PatientsMonth>();
  for (const business of businesses) {
    for (const row of business.months) {
      const sum = months.get(row.month) ?? { month: row.month, registered: 0, totalRegistered: 0, firstTime: 0, returning: 0, completed: 0, revenue: 0 };
      sum.registered += row.registered;
      sum.totalRegistered += row.totalRegistered;
      sum.firstTime += row.firstTime;
      sum.returning += row.returning;
      if (business.currency === currency) {
        sum.completed += row.completed;
        sum.revenue = cents(sum.revenue + row.revenue);
      }
      months.set(row.month, sum);
    }
  }
  const services = new Map<string, PatientsFigures["services"][number]>();
  for (const service of money.flatMap((figures) => figures.services)) {
    // «TERAPIA INDIVIDUAL» y «Terapia individual» son el mismo servicio.
    const key = service.name.trim().toLocaleLowerCase("es");
    const sum = services.get(key) ?? { name: service.name.trim(), completed: 0, revenue: 0 };
    sum.completed += service.completed;
    sum.revenue = cents(sum.revenue + service.revenue);
    services.set(key, sum);
  }
  const demand = new Map<string, PatientsFigures["demand"][number]>();
  for (const cell of all.flatMap((figures) => figures.demand)) {
    const key = `${cell.day}-${cell.hour}`;
    demand.set(key, { ...cell, appointments: (demand.get(key)?.appointments ?? 0) + cell.appointments });
  }
  const revenue = total(money, (figures) => figures.revenue);
  return {
    totalRegistered: total(businesses, (business) => business.registered),
    upcoming: total(businesses, (business) => business.upcoming),
    registered: total(all, (figures) => figures.registered),
    attended: total(all, (figures) => figures.attended),
    returned: total(all, (figures) => figures.returned),
    visits: [0, 1, 2, 3].map((index) => total(all, (figures) => figures.visits[index])) as PatientsFigures["visits"],
    booked: total(all, (figures) => figures.booked),
    online: total(all, (figures) => figures.online),
    completed: total(all, (figures) => figures.completed),
    noShow: total(all, (figures) => figures.noShow),
    cancelled: total(all, (figures) => figures.cancelled),
    revenue,
    services: [...services.values()].sort((a, b) => b.revenue - a.revenue || b.completed - a.completed || a.name.localeCompare(b.name, "es")),
    demand: [...demand.values()],
    months: [...months.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-MONTHS_SHOWN),
    currency,
    otherCurrency: businesses.length - counted.length,
    average: averageOf({ revenue, completed: total(money, (figures) => figures.completed) }),
  };
}

/** Los servicios que más ganan y, si sobra más de uno, «Otros» con los demás. */
export function topServices(services: PatientsFigures["services"]): PatientsFigures["services"] {
  if (services.length <= SERVICES_SHOWN + 1) return services;
  const rest = services.slice(SERVICES_SHOWN);
  return [...services.slice(0, SERVICES_SHOWN), { name: "Otros", completed: total(rest, (item) => item.completed), revenue: total(rest, (item) => item.revenue) }];
}

export interface FunnelStep {
  label: string;
  value: number;
}

/** Del registro a venir seguido: cada paso es parte del anterior. En un periodo empieza en los atendidos: los registrados son de otro momento. */
export function funnelSteps(summary: PatientsSummary, sinceStart: boolean): FunnelStep[] {
  const steps = [
    { label: "Atendidos", value: summary.attended },
    { label: "Han vuelto", value: summary.returned },
    { label: "Vinieron 4 veces o más", value: summary.visits[2] + summary.visits[3] },
  ];
  return sinceStart ? [{ label: "Registrados", value: summary.totalRegistered }, ...steps] : steps;
}

/** Las casillas del mapa de días y horas: de lunes a domingo, y de la primera a la última hora con citas. */
export function demandMap(demand: PatientsFigures["demand"]) {
  const hours = demand.map((cell) => cell.hour);
  const first = Math.min(...hours);
  const days: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];
  return {
    days,
    hours: hours.length === 0 ? [] : Array.from({ length: Math.max(...hours) - first + 1 }, (_, index) => first + index),
    counts: new Map(demand.map((cell) => [`${cell.day}-${cell.hour}`, cell.appointments])),
    max: Math.max(0, ...demand.map((cell) => cell.appointments)),
  };
}

/** Los negocios, de más a menos ganado; empatados, el que tiene más pacientes. */
export const rankBusinesses = (businesses: BusinessPatients[]) =>
  businesses.toSorted((a, b) => (b.figures?.revenue ?? 0) - (a.figures?.revenue ?? 0) || b.registered - a.registered || a.name.localeCompare(b.name, "es"));
