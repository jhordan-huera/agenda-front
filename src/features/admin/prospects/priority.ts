/**
 * La prioridad de un prospecto (spec 076, 2026-12-23): quién es más probable que compre. Va escrita al inicio de sus notas
 * («Prioridad alta: agenda por WhatsApp.»), no en una columna aparte: así la hoja de Google sigue con el mismo código.
 */
export const PRIORITIES = ["alta", "media", "baja"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_LABELS: Record<Priority, string> = { alta: "Alta", media: "Media", baja: "Baja" };

const PREFIX = /^\s*prioridad\s+(alta|media|baja)\b\s*[:.,;–—-]?\s*/i;

/** Las notas de la celda, sin la prioridad con la que empiezan. */
export function splitNotes(text: string): { priority: Priority | null; notes: string } {
  const found = PREFIX.exec(text);
  return found ? { priority: found[1].toLowerCase() as Priority, notes: text.slice(found[0].length).trim() } : { priority: null, notes: text };
}

/** Las notas como van en la celda. */
export function joinNotes(priority: Priority | null, notes: string): string {
  if (!priority) return notes;
  const rest = splitNotes(notes).notes;
  return `Prioridad ${priority}${rest ? `: ${rest}` : "."}`;
}

/** La alta primero y quien no tiene, al final. */
export const priorityRank = (priority: Priority | null) => (priority ? PRIORITIES.indexOf(priority) : PRIORITIES.length);

/**
 * La nota de alguien de la lista al ponerle la prioridad de un Excel: la suya queda entera, detrás del motivo. Si la del Excel ya
 * la incluye, no se repite.
 */
export function notesWithReason(notes: string, uploaded: string): string {
  const own = notes.trim();
  if (!own || uploaded.includes(own)) return uploaded;
  const reason = /^.*?[.!?](?=\s|$)/s.exec(uploaded)?.[0] ?? uploaded;
  return reason ? `${reason} ${own}` : own;
}
