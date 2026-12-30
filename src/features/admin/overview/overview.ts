import { formatUsdAmount } from "@/lib/constants/business";
import { getPlan } from "@/lib/constants/plans";
import { formatDate, plural } from "@/lib/format";
import type { AdminBusinessSummary, AdminPlanRequest, DailyCounts, ISODate, PaidMonths, PlatformBilling, PlatformStats, ReferralReward, StalledBusiness } from "@/types";
import type { ChartColumn } from "../columns-chart";
import { idle, nearLimit, nextPlan, topGrowing } from "../sales-lists";

/**
 * Lo que el Resumen del super admin calcula en el navegador (spec 080): lo que hay por resolver, las oportunidades y las series de
 * las gráficas. Sin React, para comprobarlo con `npm run check:overview`.
 */

/** A dónde llevan las que se resuelven en la misma página. */
export const REWARDS_ID = "descuentos";
export const HEALTH_ID = "salud";

export interface TodoItem {
  key: "health" | "review" | "overdue" | "plans" | "stalled" | "rewards";
  count: number;
  title: string;
  /** De quién es (el más antiguo, si hay varios). */
  detail: string;
  action: string;
  to: string;
}

const withOthers = (name: string, count: number) => (count > 1 ? `${name} y ${count - 1} más` : name);

/**
 * «Por resolver», lo más urgente primero. Cuenta lo mismo que los números del menú (spec 067) y, además, lo que falla en el
 * sistema (`problems`: los nombres de lo que está en rojo).
 */
export function todoOf({
  billing,
  requests,
  rewards,
  stalled = [],
  problems,
}: {
  billing: PlatformBilling | undefined;
  requests: Pick<AdminPlanRequest, "status" | "businessName" | "requestedPlan">[];
  rewards: Pick<ReferralReward, "referrer">[];
  /** Los negocios nuevos que siguen sin citas (spec 082), el más antiguo primero. */
  stalled?: StalledBusiness[];
  problems: string[];
}): TodoItem[] {
  const items: TodoItem[] = [];
  if (problems.length > 0) {
    items.push({ key: "health", count: problems.length, title: plural(problems.length, "falla del sistema", "fallas del sistema"), detail: problems.join(", "), action: "Ver", to: `#${HEALTH_ID}` });
  }
  if (billing && billing.inReview > 0) {
    const first = billing.oldest?.inReview;
    items.push({
      key: "review",
      count: billing.inReview,
      title: plural(billing.inReview, "comprobante", "comprobantes"),
      detail: !first ? "Por revisar" : billing.inReview > 1 ? withOthers(first.business.name, billing.inReview) : `${first.business.name} · ${formatUsdAmount(first.amount)}`,
      action: "Revisar",
      to: "/admin/billing",
    });
  }
  if (billing && billing.overdue > 0) {
    const first = billing.oldest?.overdue;
    items.push({
      key: "overdue",
      count: billing.overdue,
      title: plural(billing.overdue, "cobro atrasado", "cobros atrasados"),
      detail: !first ? "De las mensualidades" : billing.overdue > 1 ? withOthers(first.business.name, billing.overdue) : `${first.business.name} · ${plural(first.daysLate, "día", "días")}`,
      action: "Ver",
      to: "/admin/billing?estado=atrasados",
    });
  }
  const pending = requests.filter((request) => request.status === "pending");
  if (pending.length > 0) {
    items.push({
      key: "plans",
      count: pending.length,
      title: plural(pending.length, "solicitud de plan", "solicitudes de plan"),
      detail: pending.length > 1 ? withOthers(pending[0].businessName, pending.length) : `${pending[0].businessName} · ${getPlan(pending[0].requestedPlan).name}`,
      action: "Responder",
      to: "/admin/plans",
    });
  }
  if (stalled.length > 0) {
    const [first] = stalled;
    items.push({
      key: "stalled",
      count: stalled.length,
      title: plural(stalled.length, "negocio sin empezar", "negocios sin empezar"),
      detail: stalled.length > 1 ? withOthers(first.name, stalled.length) : `${first.name} · ${plural(first.days, "día", "días")} sin citas`,
      action: "Escribirle",
      to: `/admin/businesses/${first.id}`,
    });
  }
  if (rewards.length > 0) {
    items.push({
      key: "rewards",
      count: rewards.length,
      title: plural(rewards.length, "descuento", "descuentos"),
      detail: withOthers(rewards[0].referrer.name, new Set(rewards.map((reward) => reward.referrer.id)).size),
      action: "Aplicar",
      to: `#${REWARDS_ID}`,
    });
  }
  return items;
}

export interface Opportunity {
  id: string;
  name: string;
  text: string;
  /** Lo que conviene hacer; siempre abre la ficha del negocio. */
  action: string;
}

/** Cuántas se muestran. */
export const OPPORTUNITIES_SHOWN = 4;

/**
 * A quién ofrecerle o escribirle, cada negocio una vez: los que llegan al tope de su plan, los que dejaron de usarlo y los que más
 * crecen, si hay un plan mayor que ofrecerles.
 */
export function opportunitiesOf(businesses: AdminBusinessSummary[], today: ISODate): Opportunity[] {
  const found = new Map<string, Opportunity>();
  const add = ({ business }: AdminBusinessSummary, text: string, action: string) => {
    if (!found.has(business.id)) found.set(business.id, { id: business.id, name: business.name, text, action });
  };
  for (const { summary, text, offer } of nearLimit(businesses)) add(summary, text, offer ? `Ofrecer ${offer.name}` : "Ver negocio");
  for (const { summary, days } of idle(businesses, today)) add(summary, days === null ? "Todavía sin actividad" : `Sin actividad hace ${days} días`, "Escribirle");
  for (const { summary, change } of topGrowing(businesses)) {
    const offer = nextPlan(summary.usage.plan);
    if (offer) add(summary, change.kind === "new" ? `Empezó este mes con ${summary.growth.current} citas` : `Creció ${change.percent} % este mes`, `Ofrecer ${offer.name}`);
  }
  return [...found.values()];
}

export interface DayPoint {
  day: number;
  current: number | null;
  previous: number | null;
}

/** Suma día a día; donde el mes no tiene ese día (o todavía no llega), null para cortar la línea. */
export function accumulate(daily: PlatformStats["growth"]["daily"], metric: keyof DailyCounts): DayPoint[] {
  let current = 0;
  let previous = 0;
  return daily.map((day) => {
    if (day.current) current += day.current[metric];
    if (day.previous) previous += day.previous[metric];
    return { day: day.day, current: day.current ? current : null, previous: day.previous ? previous : null };
  });
}

/** Lo que va del mes, para una mini gráfica. */
export const trendOf = (daily: PlatformStats["growth"]["daily"] | undefined, metric: keyof DailyCounts) =>
  accumulate(daily ?? [], metric).flatMap((point) => (point.current === null ? [] : [point.current]));

/** Los negocios que había al final de cada mes, de los seis últimos. */
export function businessesTrend({ businesses, signupsByMonth }: Pick<PlatformStats, "businesses" | "signupsByMonth">): number[] {
  let total = businesses.total;
  return signupsByMonth
    .toReversed()
    .map(({ count }) => {
      const atEnd = total;
      total -= count;
      return atEnd;
    })
    .toReversed();
}

/** Los más usados este mes, para «Citas por negocio». */
export const BUSINESSES_SHOWN = 5;
export const busiest = (businesses: AdminBusinessSummary[]) =>
  businesses
    .filter(({ business, growth }) => business.status === "active" && growth && (growth.current > 0 || growth.previous > 0))
    .sort((a, b) => b.growth.current - a.growth.current || b.growth.previous - a.growth.previous)
    .slice(0, BUSINESSES_SHOWN);

/** «$146», «$9,99» o «$1.250», para una columna angosta. */
export function shortUsd(amount: number): string {
  if (amount < 100 && !Number.isInteger(amount)) return formatUsdAmount(amount);
  return `$${String(Math.round(amount)).replace(/\B(?=(\d{3})+$)/g, ".")}`;
}

/** «$146» o «$146,50»: sin los centavos si no hay. */
export const usd = (amount: number) => (Number.isInteger(amount) ? shortUsd(amount) : formatUsdAmount(amount));

/** «ene», «sep»… de «AAAA-MM». */
export const shortMonth = (month: string) => formatDate(`${month}-01`, "MMM").replace(".", "").slice(0, 3);
export const longMonth = (month: string) => formatDate(`${month}-01`, "MMMM");

/** Lo cobrado cada mes, para sus columnas. */
export const paidColumns = (paid: PaidMonths): ChartColumn[] =>
  paid.byMonth.map(({ month, amount }) => ({ key: month, label: shortMonth(month), value: amount, text: shortUsd(amount), spoken: `${longMonth(month)}: ${formatUsdAmount(amount)}` }));
