import type { ReactNode } from "react";
import { Link } from "react-router";
import { ChevronRight } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";

const CARD = "panel-rise group flex min-w-0 flex-col rounded-xl bg-card px-3.5 pt-3.5 pb-3 text-left ring-1 ring-foreground/10 sm:px-4";
const ACTIVE = "cursor-pointer outline-none transition-shadow hover:ring-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50";

/** La fila de cifras de una página (specs 080 y 081): dos por fila (si sobra una, a lo ancho) y, donde caben, todas en una. */
export const FIGURE_ROW = "grid grid-cols-2 gap-3 @max-[46rem]:[&>*:last-child:nth-child(odd)]:col-span-2 @[46rem]:auto-cols-fr @[46rem]:grid-flow-col @[46rem]:grid-cols-none";

interface FigureCardProps {
  label: string;
  value: ReactNode;
  /** Su cambio, o lo que conviene saber de ella. */
  chip?: ReactNode;
  /** Debajo: una mini gráfica (Sparkline) o qué parte es (ShareBar). */
  children?: ReactNode;
  /** Lo que la vista no dice con palabras, para el lector de pantalla. */
  spoken?: string;
  to?: string;
  onClick?: () => void;
  /** Si filtra la lista de abajo: puesta o no. Sin él, abre un detalle. */
  pressed?: boolean;
  /** Lo que abre no es una ventana, sino una pestaña de la misma página. */
  opens?: "tab";
}

/** Una cifra con su cambio y su mini gráfica. Si se toca, lleva a donde se resuelve, abre su detalle o filtra. */
export function FigureCard({ label, value, chip, children, spoken, to, onClick, pressed, opens }: FigureCardProps) {
  const active = to !== undefined || onClick !== undefined;
  const content = (
    <>
      <span className="flex items-center justify-between gap-1 text-xs text-muted-foreground max-[300px]:text-[0.6875rem] sm:text-[0.8125rem]">
        {label}
        {active && pressed === undefined && (
          <ChevronRight aria-hidden className="size-4 shrink-0 transition-[color,translate] group-hover:translate-x-0.5 group-hover:text-foreground max-sm:hidden" />
        )}
      </span>
      <span className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="text-2xl leading-tight font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums sm:text-[1.75rem]">
          <CountUp>{value}</CountUp>
        </span>
        {chip}
      </span>
      {children && <span className="mt-auto block pt-2">{children}</span>}
      {spoken && <span className="sr-only">. {spoken}</span>}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={cn(CARD, ACTIVE)}>
        {content}
      </Link>
    );
  }
  if (!onClick) return <div className={CARD}>{content}</div>;
  return (
    <button
      type="button"
      aria-haspopup={pressed === undefined && !opens ? "dialog" : undefined}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(CARD, ACTIVE, pressed && "bg-accent ring-2 ring-ink/60 hover:ring-ink/60")}
    >
      {content}
    </button>
  );
}

const CHIPS = {
  plain: "bg-muted text-muted-foreground",
  good: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  warning: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  bad: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
};

/** Unas palabras al lado de la cifra, cuando dicen más que un porcentaje. */
export function FigureChip({ tone = "plain", children }: { tone?: keyof typeof CHIPS; children: ReactNode }) {
  return <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums", CHIPS[tone])}>{children}</span>;
}

/** Qué parte del total es una cifra que no tiene historia. Los números van escritos: para el lector de pantalla no existe. */
export function ShareBar({ share, warning, className }: { share: number; warning?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("block h-2 overflow-hidden rounded-full bg-muted", className)}>
      <span className={cn("panel-grow-x block h-full rounded-full", warning ? "bg-amber-500" : "bg-primary")} style={{ width: `${Math.min(Math.max(share, 0), 1) * 100}%` }} />
    </span>
  );
}

/** Las cifras mientras llegan, con su mismo alto. */
export function FigureRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className={FIGURE_ROW} aria-hidden>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-[7.75rem] rounded-xl" />
      ))}
    </div>
  );
}
