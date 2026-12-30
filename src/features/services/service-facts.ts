import { describeServiceModes } from "@/lib/constants/business";
import { formatCurrency, formatDuration } from "@/lib/format";
import type { Service } from "@/types";

const PEOPLE: Record<number, string> = { 2: "en pareja", 3: "en familia (3 personas)" };

/** Lo que dura, dónde y con quién, en una línea: «30 min, en el local». Que es individual no se dice: es lo normal (spec 083). */
export function serviceFacts(service: Service, people: number): string {
  const modes = describeServiceModes(service.modes);
  return [formatDuration(service.durationMinutes), modes.charAt(0).toLowerCase() + modes.slice(1), PEOPLE[people]].filter(Boolean).join(", ");
}

/** Lo que no es como en los demás (spec 083): por qué no sale en la página de reservas, si oculta el precio y el recargo a domicilio. */
export function serviceNotes(service: Service, offered: boolean): string[] {
  const notes: string[] = [];
  if (!service.isActive) notes.push("No sale en tu página: está inactivo");
  else if (!offered) notes.push("No sale en tu página: nadie lo atiende");
  else if (!service.showPrice) notes.push("Tu página no muestra el precio");
  if (service.modes.includes("home") && service.homeVisitFee > 0) notes.push(`A domicilio, ${formatCurrency(service.homeVisitFee)} más`);
  return notes;
}

export const servicePrice = (service: Service) => (service.price === 0 && service.showPrice ? "Gratis" : formatCurrency(service.price));
