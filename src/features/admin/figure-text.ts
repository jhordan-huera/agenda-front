/** Una cifra ya escrita («$1.250», «74 %»), en partes, para poder contar hasta ella. Sin React, para `npm run check:admin-modules`. */
export interface Figure {
  before: string;
  value: number;
  decimals: number;
  /** Con punto de miles. */
  grouped: boolean;
  after: string;
}

/** null si el texto no es sólo una cifra con su signo o su unidad: una fecha o una frase no cuentan. */
export function parseFigure(text: string): Figure | null {
  const match = /^(\$?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(\s?(?:%|GB|MB|KB))?$/.exec(text);
  if (!match) return null;
  const [, before, whole, fraction = "", after = ""] = match;
  return { before, value: Number(`${whole.replaceAll(".", "")}.${fraction || 0}`), decimals: fraction.length, grouped: whole.includes("."), after };
}

/** La cifra a mitad del conteo, con la misma forma. */
export function writeFigure({ before, decimals, grouped, after }: Figure, value: number): string {
  const [whole, fraction] = value.toFixed(decimals).split(".");
  return `${before}${grouped ? whole.replace(/\B(?=(\d{3})+$)/g, ".") : whole}${fraction ? `,${fraction}` : ""}${after}`;
}
