import type { ScheduleDayInput } from "@/lib/validations/schedule";

/** Las horas de un día en palabras (spec 083): «08:00 a 13:00», una por intervalo y en orden; cerrado, ninguna. */
export function summarizeDay(day: ScheduleDayInput): string[] {
  if (!day.isActive) return [];
  return [...day.intervals].sort((a, b) => a.start.localeCompare(b.start)).map(({ start, end }) => `${start} a ${end}`);
}
