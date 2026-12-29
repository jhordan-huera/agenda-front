import { key, type Prospect } from "@/lib/prospects";
import type { ISODate } from "@/types";

/**
 * Los que se saltaron hoy en la lista del día (spec 079), en este aparato: mañana vuelven a salir. Sólo una huella de cada nombre,
 * para no dejar los negocios guardados en el navegador.
 */
const STORAGE = "agenda360:prospects-skipped";

export function skipMark({ name }: Pick<Prospect, "name">): string {
  let hash = 5381;
  for (const letter of key(name)) hash = (Math.imul(hash, 33) ^ letter.codePointAt(0)!) >>> 0;
  return hash.toString(36);
}

export function readSkipped(today: ISODate): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "null") as { date?: string; marks?: string[] } | null;
    return saved?.date === today && Array.isArray(saved.marks) ? saved.marks : [];
  } catch {
    return [];
  }
}

export function saveSkipped(today: ISODate, marks: string[]) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify({ date: today, marks }));
  } catch {
    // Sin almacenamiento, vale mientras la página está abierta.
  }
}
