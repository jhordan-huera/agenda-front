import { formatUsdAmount } from "@/lib/constants/business";
import { getPlan } from "@/lib/constants/plans";
import { plural, toZonedDate } from "@/lib/format";
import { addDaysISO, addMonthsISO, daysBetween } from "@/lib/time";
import type { AdminBusinessSummary, ISODate } from "@/types";
import type { ChartColumn } from "../columns-chart";
import { longMonth, shortMonth } from "../overview/overview";
import { NEAR_LIMIT } from "../sales-lists";

/**
 * Lo que «Negocios» calcula en el navegador con su lista (spec 081). Sin React, para comprobarlo con `npm run check:businesses`.
 */

const MONTHS = 6;
/** Los tipos de la barra; los que pasan de ahí se juntan en «Otros». */
const TYPES_SHOWN = 5;
/** Lo que dura la prueba: al terminar, el negocio pasa a Pro (lo hace el servidor). */
const TRIAL_DAYS = 15;

const createdOn = ({ business }: AdminBusinessSummary) => toZonedDate(business.createdAt);
const isActive = ({ business }: AdminBusinessSummary) => business.status === "active";
const lastMonths = (today: ISODate) => Array.from({ length: MONTHS }, (_, index) => addMonthsISO(`${today.slice(0, 7)}-01`, index + 1 - MONTHS).slice(0, 7));

/** Los negocios creados en cada uno de los seis últimos meses. */
export function signupColumns(businesses: AdminBusinessSummary[], today: ISODate): ChartColumn[] {
  return lastMonths(today).map((month) => {
    const value = businesses.filter((summary) => createdOn(summary).startsWith(month)).length;
    return { key: month, label: shortMonth(month), value, text: String(value), spoken: `${longMonth(month)}: ${plural(value, "negocio nuevo", "negocios nuevos")}` };
  });
}

/** Cuántos había al final de cada uno de esos meses, para la mini gráfica. */
export const totalByMonth = (businesses: AdminBusinessSummary[], today: ISODate) =>
  lastMonths(today).map((month) => businesses.filter((summary) => createdOn(summary).slice(0, 7) <= month).length);

export interface TypeCount {
  key: string;
  label: string;
  count: number;
}

/** Los negocios por tipo, de más a menos. */
export function byType(businesses: AdminBusinessSummary[], labelOf: (category: string) => string | undefined): TypeCount[] {
  const counts = new Map<string, number>();
  for (const { business } of businesses) counts.set(business.category, (counts.get(business.category) ?? 0) + 1);
  const types = [...counts.entries()]
    .map(([key, count]) => ({ key, label: labelOf(key) || "Sin tipo", count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es"));
  if (types.length <= TYPES_SHOWN + 1) return types;
  const rest = types.slice(TYPES_SHOWN);
  return [...types.slice(0, TYPES_SHOWN), { key: "otros", label: "Otros", count: rest.reduce((sum, { count }) => sum + count, 0) }];
}

export interface MonthlyIncome {
  total: number;
  /** Cuántos pagan. */
  paying: number;
}

/** Lo que suman las mensualidades de los activos; null con una API que todavía no las trae. */
export function monthlyIncome(businesses: AdminBusinessSummary[]): MonthlyIncome | null {
  const active = businesses.filter(isActive);
  if (businesses.length === 0 || businesses.some(({ monthlyFee }) => monthlyFee === undefined)) return null;
  const cents = active.reduce((sum, { monthlyFee }) => sum + Math.round(monthlyFee! * 100), 0);
  return { total: cents / 100, paying: active.filter(({ monthlyFee }) => monthlyFee! > 0).length };
}

/** «$14,99»; con el plan Free, «En prueba»; si no se le cobra, «Sin cobro»; null con una API que no lo trae. */
export function feeText({ monthlyFee, usage }: AdminBusinessSummary): string | null {
  if (monthlyFee === undefined) return null;
  if (monthlyFee > 0) return formatUsdAmount(monthlyFee);
  return usage.plan === "free" ? "En prueba" : "Sin cobro";
}

/** «Pro» o, en la prueba, «Free · quedan 6 días». */
export function planText({ usage, subscription, business }: AdminBusinessSummary, today: ISODate): string {
  const { name } = getPlan(usage.plan);
  if (usage.plan !== "free" || !subscription || business.status !== "active") return name;
  const left = daysBetween(today, addDaysISO(toZonedDate(subscription.planSince), TRIAL_DAYS));
  if (left < 0) return name;
  return `${name} · ${left === 0 ? "termina hoy" : left === 1 ? "queda 1 día" : `quedan ${left} días`}`;
}

export interface PlanUse {
  /** De 0 a 1; null: su plan no tiene tope. */
  share: number | null;
  /** Cerca del límite, como en `nearLimit`: por sus citas o sus pacientes. */
  near: boolean;
  text: string;
}

/** Lo que más llenó de su plan, sus citas del mes o sus pacientes; si no tienen tope, sus usuarios (llenarlos no es un aviso). */
export function planUse({ usage }: AdminBusinessSummary): PlanUse {
  const { limits } = usage;
  const capped = (uses: { used: number; limit: number | null; what: string }[]) => uses.filter((use): use is { used: number; limit: number; what: string } => Boolean(use.limit));
  const main = capped([
    { used: usage.appointmentsThisMonth, limit: limits.appointmentsPerMonth, what: "citas" },
    { used: usage.clients, limit: limits.clients, what: "pacientes" },
  ]);
  const uses = main.length > 0 ? main : capped([{ used: usage.users, limit: limits.users, what: "usuarios" }]);
  if (uses.length === 0) return { share: null, near: false, text: "Sin tope" };
  const fullest = uses.reduce((a, b) => (b.used / b.limit > a.used / a.limit ? b : a));
  const share = fullest.used / fullest.limit;
  return { share: Math.min(share, 1), near: main.length > 0 && share >= NEAR_LIMIT, text: `${fullest.used} de ${fullest.limit} ${fullest.what}` };
}

export const recentTotal = ({ recent }: AdminBusinessSummary) => recent?.reduce((sum, value) => sum + value, 0) ?? null;
