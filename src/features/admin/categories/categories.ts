import type { AdminBusinessCategory, AdminBusinessSummary } from "@/types";
import { recentTotal } from "../businesses/businesses";

/** Lo que «Categorías» calcula con las suyas y la lista de negocios (spec 081). Sin React, para comprobarlo con `npm run check:admin-modules`. */

/** Las que se ven en la gráfica. */
export const CATEGORIES_SHOWN = 6;

export interface CategoryUse {
  id: string;
  name: string;
  businesses: number;
  /** Las citas de sus negocios activos en 30 días; null con una API que no las trae. */
  appointments: number | null;
}

/** Las que tienen negocios, de más a menos citas (sin las citas, por negocios). */
export function categoryUse(categories: AdminBusinessCategory[], rows: AdminBusinessSummary[]): CategoryUse[] {
  const known = rows.length > 0 && rows.every((row) => row.recent !== undefined);
  return categories
    .filter(({ businessCount }) => businessCount > 0)
    .map(({ id, name, businessCount }) => ({
      id,
      name,
      businesses: businessCount,
      appointments: known ? rows.filter(({ business }) => business.category === id && business.status === "active").reduce((sum, row) => sum + (recentTotal(row) ?? 0), 0) : null,
    }))
    .sort((a, b) => (b.appointments ?? 0) - (a.appointments ?? 0) || b.businesses - a.businesses || a.name.localeCompare(b.name, "es"));
}
