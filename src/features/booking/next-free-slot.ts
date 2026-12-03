import { getAvailableSlotsForAny, type AvailabilityContext } from "@/lib/availability";
import { capitalize, formatDate } from "@/lib/format";
import { addDaysISO, daysBetween } from "@/lib/time";
import type { ISODate, TimeString } from "@/types";

/** Un día y una hora libres. */
export interface FreeSlot {
  date: ISODate;
  time: TimeString;
}

/**
 * La primera hora libre de un servicio (spec 055), con las mismas reglas que el paso «Fecha y hora»: los horarios,
 * los bloqueos, las citas ocupadas, la anticipación mínima y la máxima. Con varias agendas, la unión de sus horas
 * (como «el primero disponible»). Se busca día por día desde hoy y se para en el primero con hora.
 */
export function findNextFreeSlot(
  context: AvailabilityContext,
  durationMinutes: number,
  agendaIds: string[],
): FreeSlot | null {
  if (agendaIds.length === 0) return null;
  for (let offset = 0; offset <= context.settings.maxAdvanceDays; offset++) {
    const date = addDaysISO(context.now.date, offset);
    const [time] = getAvailableSlotsForAny(date, durationMinutes, context, agendaIds);
    if (time) return { date, time };
  }
  return null;
}

/** «a las 09:00» (y «a la 01:00»). */
function atTime(time: TimeString): string {
  return time.startsWith("01:") ? `a la ${time}` : `a las ${time}`;
}

/**
 * La próxima hora en palabras, para la lista de servicios: «Hoy a las 17:30», «Mañana, jueves 3, a las 09:00»,
 * «Viernes 4 a las 10:30» (los próximos 6 días) o «Lunes 14 de diciembre a las 09:00». `inSentence` la da para
 * seguir una frase («La próxima hora libre es mañana, jueves 3, a las 09:00»): en minúscula y con «el» delante del día.
 */
export function describeNextFreeSlot(slot: FreeSlot, today: ISODate, inSentence = false): string {
  const days = daysBetween(today, slot.date);
  const at = atTime(slot.time);
  const text =
    days === 0
      ? `hoy ${at}`
      : days === 1
        ? `mañana, ${formatDate(slot.date, "EEEE d")}, ${at}`
        : days < 7
          ? `${formatDate(slot.date, "EEEE d")} ${at}`
          : `${formatDate(slot.date, "EEEE d 'de' MMMM")} ${at}`;
  if (!inSentence) return capitalize(text);
  return days >= 2 ? `el ${text}` : text;
}

/** Sin mayúsculas, tildes, puntos ni espacios de más. */
function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[\s.,;:]+/g, " ")
    .trim();
}

/** La descripción de un servicio que sólo repite su nombre («Terapia de pareja» / «Terapia de pareja.»). */
export function isRedundantDescription(name: string, description: string): boolean {
  return normalizeText(description) !== "" && normalizeText(description) === normalizeText(name);
}
