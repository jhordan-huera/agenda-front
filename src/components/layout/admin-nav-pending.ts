import { plural } from "@/lib/format";
import type { AdminPending } from "@/types";
import type { NavPending } from "./nav-items";

/** Las partes con algo, juntas: «2 comprobantes por revisar y 1 mensualidad atrasada». */
function pendingOf(parts: [count: number, singular: string, pluralForm: string][]): NavPending {
  const some = parts.filter(([count]) => count > 0);
  return { count: some.reduce((sum, [count]) => sum + count, 0), label: some.map((part) => plural(...part)).join(" y ") };
}

/**
 * Lo pendiente de cada página del menú de /admin (spec 067), en la página donde se resuelve. Las demás no llevan
 * número: en ellas no hay nada que espere una respuesta. Las mensualidades en plazo tampoco cuentan.
 */
export function adminNavPending(pending: AdminPending | undefined): Record<string, NavPending> {
  if (!pending) return {};
  return {
    "/admin": pendingOf([[pending.referralRewards, "descuento por referidos sin aplicar", "descuentos por referidos sin aplicar"]]),
    "/admin/billing": pendingOf([
      [pending.billing.inReview, "comprobante por revisar", "comprobantes por revisar"],
      [pending.billing.overdue, "mensualidad atrasada", "mensualidades atrasadas"],
    ]),
    "/admin/plans": pendingOf([[pending.planRequests, "solicitud de plan sin responder", "solicitudes de plan sin responder"]]),
  };
}
