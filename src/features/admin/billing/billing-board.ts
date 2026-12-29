import { describeBillingDiscount } from "@/lib/constants/business";
import { formatDate, plural, toZonedDate } from "@/lib/format";
import { daysBetween } from "@/lib/time";
import type { AdminBillingCharge, AdminBillingFilter, AdminBillingList, AdminUpcomingCharge, AnalyticsMonth, ISODate } from "@/types";
import { isMonth } from "../analytics/analytics-period";

/**
 * Lo que «Cobros» calcula en el navegador con la vista de un mes (spec 068, data-model.md): las cifras del mes, los
 * grupos de la lista, lo que dice cada fila y la dirección. Sin React, para comprobarlo con `npm run check:billing-board`.
 */

export type FigureKey = "review" | "late" | "due" | "paid";

/** Las cuatro cifras, en este orden: su nombre, su dirección (`?estado=`) y los estados que suma. Los anulados, en ninguna. */
export const FIGURES: { key: FigureKey; label: string; slug: string; filters: AdminBillingFilter[]; one: string; many: string; empty: string }[] = [
  { key: "review", label: "Por revisar", slug: "en-revision", filters: ["in_review"], one: "comprobante", many: "comprobantes", empty: "No hay comprobantes por revisar." },
  { key: "late", label: "Atrasado", slug: "atrasados", filters: ["overdue"], one: "cobro", many: "cobros", empty: "Ningún cobro atrasado." },
  { key: "due", label: "Por pagar", slug: "por-pagar", filters: ["due", "rejected"], one: "cobro", many: "cobros", empty: "Ningún cobro en plazo." },
  { key: "paid", label: "Cobrado", slug: "pagados", filters: ["paid"], one: "cobro", many: "cobros", empty: "Ningún pago confirmado." },
];

const VOID_SLUG = "anulados";
/** Direcciones de antes que ya no tienen su propio filtro. */
const OLD_SLUGS: Record<string, FigureKey> = { rechazados: "due" };

export interface Figure {
  key: FigureKey;
  label: string;
  amount: number;
  count: number;
  /** «2 comprobantes», «1 cobro» o «Ninguno». */
  detail: string;
}

type Totals = Pick<AdminBillingList, "counts" | "amounts">;

/** Las cuatro cifras, con las sumas de la API: cuentan todos los cobros aunque la lista llegue a su tope. */
export function figuresOf({ counts, amounts }: Totals): Figure[] {
  return FIGURES.map(({ key, label, filters, one, many }) => {
    const count = filters.reduce((sum, filter) => sum + counts[filter], 0);
    const cents = filters.reduce((sum, filter) => sum + Math.round(amounts[filter] * 100), 0);
    return { key, label, count, amount: cents / 100, detail: count === 0 ? "Ninguno" : plural(count, one, many) };
  });
}

/** El filtro de un cobro: uno por pagar que ya no tiene días por delante está atrasado. */
export const filterOf = (charge: AdminBillingCharge): AdminBillingFilter =>
  charge.status === "due" && charge.overdueInDays === 0 ? "overdue" : charge.status;

export interface ChargeGroup {
  key: "review" | "waiting" | "paid";
  title: string;
  count: number;
  charges: AdminBillingCharge[];
}

/** «diciembre», o «diciembre de 2025» si no es de este año. */
export const monthName = (month: AnalyticsMonth, today: ISODate) =>
  formatDate(`${month}-01`, month.slice(0, 4) === today.slice(0, 4) ? "MMMM" : "MMMM 'de' yyyy");

/**
 * Los grupos con algún cobro, en el orden en que se resuelven. Cada uno conserva el orden de la API. Con una cifra
 * elegida, sólo lo suyo.
 */
export function groupsOf(list: Totals & Pick<AdminBillingList, "charges">, figure: FigureKey | null, month: AnalyticsMonth, today: ISODate): ChargeGroup[] {
  const chosen = figure && FIGURES.find((option) => option.key === figure)!.filters;
  const groups: { key: ChargeGroup["key"]; title: string; filters: AdminBillingFilter[] }[] = [
    { key: "review", title: "Necesitan tu revisión", filters: ["in_review"] },
    { key: "waiting", title: "Esperando el pago", filters: ["overdue", "due", "rejected"] },
    { key: "paid", title: `Cobrado en ${monthName(month, today)}`, filters: ["paid"] },
  ];
  return groups
    .map(({ key, title, filters }) => {
      const own = chosen ? filters.filter((filter) => chosen.includes(filter)) : filters;
      return {
        key,
        title,
        count: own.reduce((sum, filter) => sum + list.counts[filter], 0),
        charges: list.charges.filter((charge) => own.includes(filterOf(charge))),
      };
    })
    .filter((group) => group.count > 0);
}

/**
 * Al día (spec 069): nada por revisar, atrasado ni por pagar (con los rechazados) en la vista del mes. Entonces la
 * tarjeta «Del mes» dice «Todo al día».
 */
export const isSettled = ({ counts }: Pick<AdminBillingList, "counts">) =>
  counts.in_review + counts.overdue + counts.due + counts.rejected === 0;

/** Los próximos cobros que se ven sin «Ver los N»: dos filas de tarjetas (spec 081). */
export const UPCOMING_VISIBLE = 6;

/** «7 ene»: un próximo cobro cae siempre en el próximo mes, así que sin el año aunque sea el siguiente. */
const upcomingDate = (date: ISODate) => formatDate(date, "d MMM");

/** Cuándo es un próximo cobro: su día («Hoy», «Mañana» o «7 ene») y lo que falta («en 16 días»). */
export function upcomingText(dueDate: ISODate, today: ISODate): { day: string; left: string | null } {
  const days = daysBetween(today, dueDate);
  if (days <= 0) return { day: "Hoy", left: null };
  if (days === 1) return { day: "Mañana", left: null };
  return { day: upcomingDate(dueDate), left: `en ${days} días` };
}

/** «El próximo cobro es el 7 ene.», «… es hoy.» o «… es mañana.»; null sin próximos cobros. */
export function nextChargeText(upcoming: AdminUpcomingCharge[], today: ISODate): string | null {
  const first = upcoming[0];
  if (!first) return null;
  const days = daysBetween(today, first.dueDate);
  return `El próximo cobro es ${days <= 0 ? "hoy" : days === 1 ? "mañana" : `el ${upcomingDate(first.dueDate)}`}.`;
}

/** El total de los próximos cobros, en centavos para no arrastrar decimales. */
export const upcomingTotal = (upcoming: AdminUpcomingCharge[]) =>
  upcoming.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100;

/** Cuántos cobros no caben en la lista (la API manda 200 como mucho). */
export const hiddenCount = ({ charges, counts }: Pick<AdminBillingList, "charges" | "counts">) =>
  Math.max(0, Object.values(counts).reduce((sum, count) => sum + count, 0) - charges.length);

/** «Mensualidad de noviembre de 2026» */
export const monthOf = (charge: Pick<AdminBillingCharge, "dueDate">) => `Mensualidad de ${formatDate(charge.dueDate, "MMMM 'de' yyyy")}`;

/** «18 dic», o «18 dic 2025» si no es de este año. */
const shortDate = (date: ISODate, today: ISODate) => formatDate(date, date.slice(0, 4) === today.slice(0, 4) ? "d MMM" : "d MMM yyyy");

/** «Vence hoy» o «Vencía el 18 dic»; si ya no se paga, sólo su día de pago. */
export function dueText(charge: Pick<AdminBillingCharge, "status" | "dueDate">, today: ISODate): string {
  if (charge.status === "paid" || charge.status === "void") return `Día de pago: ${shortDate(charge.dueDate, today)}`;
  return charge.dueDate === today ? "Vence hoy" : `Vencía el ${shortDate(charge.dueDate, today)}`;
}

/** «de hoy», «de ayer» o «del 12 dic». */
function dayText(iso: string, today: ISODate): string {
  const date = toZonedDate(iso);
  const days = daysBetween(date, today);
  return days <= 0 ? "de hoy" : days === 1 ? "de ayer" : `del ${shortDate(date, today)}`;
}

export interface StatusLine {
  text: string;
  /** El color del punto (y del texto, si está atrasado): siempre acompaña a las palabras. */
  tone: "review" | "late" | "plain" | "paid";
  /** Lo demás, una línea cada uno. */
  details: string[];
}

/** Lo que dice cada fila de su cobro. */
export function statusLine(charge: AdminBillingCharge, today: ISODate): StatusLine {
  const discount = describeBillingDiscount(charge);
  const details = (...lines: (string | null | false | undefined)[]) => [...lines, discount].filter((line): line is string => Boolean(line));
  switch (filterOf(charge)) {
    case "in_review":
      return {
        text: charge.receipt ? `Comprobante ${dayText(charge.receipt.createdAt, today)}` : "En revisión",
        tone: "review",
        details: details(charge.rejectionReason && `Lo rechazaste antes: ${charge.rejectionReason}`),
      };
    case "overdue":
      return { text: plural(charge.daysLate, "día de atraso", "días de atraso"), tone: "late", details: details() };
    case "due":
      return {
        text: "Por pagar",
        tone: "plain",
        details: details(charge.overdueInDays === 1 ? "Atrasado desde mañana" : `Atrasado en ${charge.overdueInDays} días`),
      };
    case "rejected":
      return { text: "Rechazado, espera otro comprobante", tone: "plain", details: details(charge.rejectionReason && `Motivo: ${charge.rejectionReason}`) };
    case "paid":
      return {
        text: charge.paidAt ? `Pagado el ${shortDate(toZonedDate(charge.paidAt), today)}` : "Pagado",
        tone: "paid",
        // Por transferencia es lo normal: sólo se dice la excepción (spec 069). El panel «Ver» dice cómo se pagó.
          details: details(charge.paidMethod === "other" && `Sin comprobante${charge.paidNote ? `: ${charge.paidNote}` : ""}`),
      };
    case "void":
      return { text: `Anulado el ${shortDate(toZonedDate(charge.updatedAt), today)}`, tone: "plain", details: details(charge.voidReason && `Motivo: ${charge.voidReason}`) };
  }
}

/** Los motivos de un toque al rechazar: escriben el texto, que se puede cambiar antes de enviarlo. */
export const REJECT_REASONS = ["No llegó la transferencia", "El monto no coincide", "No se lee el comprobante"];

export interface BoardView {
  /** La cifra elegida; null: la lista completa. */
  figure: FigureKey | null;
  /** La línea de anulados, abierta. */
  showVoid: boolean;
  month: AnalyticsMonth;
}

/** La vista de una dirección (`?estado=` y `?mes=`). Lo que no existe se ignora. */
export function viewFromParams(params: URLSearchParams, currentMonth: AnalyticsMonth): BoardView {
  const slug = params.get("estado") ?? "";
  const month = params.get("mes");
  return {
    figure: FIGURES.find((option) => option.slug === slug)?.key ?? OLD_SLUGS[slug] ?? null,
    showVoid: slug === VOID_SLUG,
    month: isMonth(month) ? month : currentMonth,
  };
}

/** La dirección con los cambios: sin `?estado=` es la lista completa y sin `?mes=`, el mes actual. Lo demás se conserva. */
export function viewParams(params: URLSearchParams, view: BoardView, currentMonth: AnalyticsMonth): URLSearchParams {
  const next = new URLSearchParams(params);
  const slug = view.showVoid ? VOID_SLUG : FIGURES.find((option) => option.key === view.figure)?.slug;
  if (slug) next.set("estado", slug);
  else next.delete("estado");
  if (view.month === currentMonth) next.delete("mes");
  else next.set("mes", view.month);
  return next;
}
