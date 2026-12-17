import type { AnalyticsSnapshot, BusinessAnalytics, CategoryAnalytics, DayOfWeek, PlatformTotals } from "@/types";
import { formatCount } from "./analytics-format";
import { salesPeriod, type PeriodSnapshot } from "./analytics-period";

/**
 * Lo que la analítica calcula en el navegador con la foto del día (spec 066, data-model.md): las cifras de la franja,
 * los totales de «Comparar» con filtros, los motivos de salud más repetidos, las frases para ventas y las filas de cada
 * tipo. Sin React, para comprobarlo con `npm run check:analytics-view`. No cambia ninguna cifra de la foto: sólo suma y
 * ordena lo que ya trae.
 */

/** «+45 %» frente a «antes»: «new» si antes no hubo citas y ahora sí; null sin citas en ninguno. */
export type Growth = number | "new" | null;

export interface Totals {
  appointments: number;
  previousAppointments: number;
  growth: Growth;
  unclosed: number;
  /** Negocios con alguna cita sin cerrar. */
  unclosedBusinesses: number;
  /** Las monedas de los negocios: con más de una, los ingresos no se suman. */
  currencies: string[];
  estimatedRevenue: number;
  collected: number;
  healthy: number;
  /** «En riesgo» o «críticos». */
  atRisk: number;
  businesses: number;
}

const isActive = (business: BusinessAnalytics) => business.status === "active";

/** Las sumas de unos negocios (antes, `summarize` del resumen de «Comparar»). */
export function sumBusinesses(rows: BusinessAnalytics[]): Totals {
  const sum = (pick: (business: BusinessAnalytics) => number) => rows.reduce((total, business) => total + pick(business), 0);
  const appointments = sum((business) => business.appointments);
  const previousAppointments = sum((business) => business.previousAppointments);
  return {
    appointments,
    previousAppointments,
    growth: previousAppointments > 0 ? (appointments - previousAppointments) / previousAppointments : appointments > 0 ? "new" : null,
    unclosed: sum((business) => business.unclosed),
    unclosedBusinesses: rows.filter((business) => business.unclosed > 0).length,
    currencies: [...new Set(rows.map((business) => business.currency))].sort(),
    estimatedRevenue: sum((business) => business.estimatedRevenue),
    collected: sum((business) => business.collected),
    healthy: rows.filter((business) => business.health.group === "healthy").length,
    atRisk: rows.filter((business) => business.health.group !== "healthy").length,
    businesses: rows.length,
  };
}

export interface PlatformKpis extends Totals {
  /** Reservas online entre las citas sin cancelar (null en una foto de antes de la spec 057 o sin citas). */
  onlineRate: number | null;
  online: number;
  /** Las citas sin cancelar del periodo, de las que salen las online (null en una foto de antes de la 057). */
  booked: number | null;
  /** La salud es de hoy: con un mes elegido no sale (spec 057). */
  showHealth: boolean;
}

/** Las cifras de la franja: de toda la plataforma (los negocios activos), sin los filtros de «Comparar». */
export function platformKpis(snapshot: Pick<AnalyticsSnapshot, "businesses" | "platform" | "month">): PlatformKpis {
  const totals = sumBusinesses(snapshot.businesses.filter(isActive));
  const { platform } = snapshot;
  const booked = platform.booked ?? null;
  const onlineRate = platform.rates?.onlineRate ?? (booked ? platform.online / booked : null);
  return { ...totals, onlineRate, online: platform.online, booked, showHealth: !snapshot.month };
}

/** La fila de totales de «Comparar»: sólo cuando los filtros o la búsqueda dejan ver menos negocios que todos. */
export function compareTotals(rows: BusinessAnalytics[], all: BusinessAnalytics[]): Totals | null {
  return rows.length > 0 && rows.length < all.length ? sumBusinesses(rows) : null;
}

export interface ReasonCount {
  reason: string;
  businesses: number;
}

/** Los motivos de salud más repetidos entre los negocios activos («Lo que más les resta»), de más a menos. */
export function reasonTally(businesses: BusinessAnalytics[], max = 3): ReasonCount[] {
  const counts = new Map<string, number>();
  for (const business of businesses.filter(isActive)) {
    for (const reason of new Set(business.health.reasons)) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([reason, count]) => ({ reason, businesses: count }))
    .sort((a, b) => b.businesses - a.businesses || a.reason.localeCompare(b.reason, "es"))
    .slice(0, max);
}

/** «1 cita» o «1.240 citas»: con un mes suelto los números pequeños son frecuentes. */
const counted = (count: number, one: string, many: string) => `${formatCount(count)} ${count === 1 ? one : many}`;

/**
 * Las frases para ventas con los totales de la plataforma, sin las que dan 0 (una frase con «0 recordatorios» no
 * vende). Vacía si todas dan 0.
 */
export function salesLines(snapshot: PeriodSnapshot & { platform: PlatformTotals }): string[] {
  const { platform } = snapshot;
  const period = salesPeriod(snapshot);
  const lines: [number, string][] = [
    [platform.appointments, `Agenda360 gestionó ${counted(platform.appointments, "cita", "citas")} ${period}.`],
    [platform.online, `Los pacientes reservaron ${counted(platform.online, "cita", "citas")} online, sin llamar ni escribir, ${period}.`],
    [platform.reminders, `Agenda360 envió ${counted(platform.reminders, "recordatorio", "recordatorios")} de citas ${period}.`],
    [
      platform.confirmations,
      platform.confirmations === 1
        ? `1 paciente confirmó su cita con «Confirmo que voy» ${period}.`
        : `${formatCount(platform.confirmations)} pacientes confirmaron su cita con «Confirmo que voy» ${period}.`,
    ],
    [platform.newClients, `Los negocios registraron ${counted(platform.newClients, "paciente nuevo", "pacientes nuevos")} ${period}.`],
  ];
  return lines.filter(([count]) => count > 0).map(([, line]) => line);
}

export interface TypeRow {
  /** El id del tipo o «sin-tipo». */
  key: string;
  category: CategoryAnalytics;
  /** Las citas del periodo de sus negocios activos, sin las canceladas. */
  appointments: number;
  /** Sus negocios activos, de más a menos citas. */
  members: BusinessAnalytics[];
  /** Los dos días y las dos horas de más demanda (los tres, al abrir la fila, están en `category`). */
  topDays: { day: DayOfWeek; appointments: number }[];
  topHours: { hour: number; appointments: number }[];
}

/** Una fila por tipo, de más a menos citas (empate: por nombre). */
export function typeRows(snapshot: Pick<AnalyticsSnapshot, "businesses" | "categories">): TypeRow[] {
  const active = snapshot.businesses.filter(isActive);
  return snapshot.categories
    .map((category) => {
      const members = active
        .filter((business) => business.category.id === category.id)
        .sort((a, b) => b.appointments - a.appointments || a.name.localeCompare(b.name, "es"));
      return {
        key: category.id ?? "sin-tipo",
        category,
        appointments: members.reduce((total, business) => total + business.appointments, 0),
        members,
        topDays: category.topDays.slice(0, 2),
        topHours: category.topHours.slice(0, 2),
      };
    })
    .sort((a, b) => b.appointments - a.appointments || a.category.name.localeCompare(b.category.name, "es"));
}
