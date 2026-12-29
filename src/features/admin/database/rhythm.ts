import type { DatabaseProjection, DatabaseTables } from "@/types";
import { PROJECTION_MIN_DAYS } from "./database-format";

/** «2 años y 4 meses», «8 meses», «menos de un mes». */
export function longMonths(months: number): string {
  const whole = Math.round(months);
  if (whole < 1) return "Menos de un mes";
  const [years, rest] = [Math.floor(whole / 12), whole % 12];
  const parts = [years > 0 && (years === 1 ? "1 año" : `${years} años`), rest > 0 && (rest === 1 ? "1 mes" : `${rest} meses`)].filter(Boolean);
  // Más allá de cinco años, los meses no dicen nada.
  return years >= 5 ? `Más de ${years} años` : parts.join(" y ");
}

export interface Rhythm {
  title: string;
  detail: string;
  /** Lo que crece al mes; null si no se sabe o no crece. */
  bytesPerMonth: number | null;
}

/** «A este ritmo» (spec 081): cuánto falta para llenarse, con la proyección de la API. */
export function rhythmOf(projection: DatabaseProjection | null, days: number): Rhythm {
  if (!projection) return { title: "Todavía no se sabe", detail: `Hacen falta ${PROJECTION_MIN_DAYS} días de fotos y hay ${days}.`, bytesPerMonth: null };
  const { bytesPerMonth, monthsTo70, monthsToFull } = projection;
  if (monthsToFull === 0) return { title: "Está llena", detail: "Toca pasar a un plan mayor de Supabase.", bytesPerMonth: bytesPerMonth > 0 ? bytesPerMonth : null };
  if (bytesPerMonth <= 0 || monthsToFull === null) return { title: "No crece", detail: `En los últimos ${projection.days} días se mantuvo igual o bajó.`, bytesPerMonth: null };
  return {
    title: longMonths(monthsToFull),
    detail: monthsTo70 === 0 ? "para llenarse. Ya pasó el 70 % del plan." : `para llenarse. Al 70 % llega en ${longMonths(monthsTo70!).toLowerCase()}.`,
    bytesPerMonth,
  };
}

/** «Emails», sin lo que va entre paréntesis: el nombre entero está en el detalle técnico. */
export const plainLabel = (label: string) => label.replace(/ \([^)]*\)$/, "");

const NEVER = /^(nunca|siempre)/i;
/** Las que se borran solas, de la que más ocupa a la que menos, con su regla en minúscula. */
export const cleanedTables = (tables: DatabaseTables, max: number) =>
  tables.app
    .filter(({ label, retention }) => label && retention && !NEVER.test(retention))
    .slice(0, max)
    .map(({ name, label, retention }) => ({ name, label: plainLabel(label!), rule: retention!.charAt(0).toLowerCase() + retention!.slice(1) }));
