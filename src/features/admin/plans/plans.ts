import { PLANS } from "@/lib/constants/plans";
import type { AdminBusinessSummary, PlanId } from "@/types";

/** Lo que «Planes» calcula con la lista de negocios (spec 081). Sin React, para comprobarlo con `npm run check:admin-modules`. */

export interface PlanFigures {
  id: PlanId;
  /** Todos los que lo tienen, también los suspendidos. */
  businesses: number;
  /** Las agendas activas de esos negocios. */
  agendas: number;
  /** Lo que pagan al mes los activos; null con una API que todavía no lo trae. */
  income: number | null;
}

export function planFigures(rows: AdminBusinessSummary[]): PlanFigures[] {
  const unknown = rows.some(({ monthlyFee }) => monthlyFee === undefined);
  return PLANS.map(({ id }) => {
    const own = rows.filter(({ subscription }) => subscription?.plan === id);
    const cents = own.filter(({ business }) => business.status === "active").reduce((sum, { monthlyFee }) => sum + Math.round((monthlyFee ?? 0) * 100), 0);
    return { id, businesses: own.length, agendas: own.reduce((sum, { usage }) => sum + usage.professionals, 0), income: unknown ? null : cents / 100 };
  });
}

/** El plan de pago con más negocios va en la tarjeta grande; si empatan, el primero. */
export const featuredPlan = (figures: PlanFigures[]): PlanId =>
  figures.filter(({ id }) => id !== "free").reduce((top, plan) => (plan.businesses > top.businesses ? plan : top)).id;
