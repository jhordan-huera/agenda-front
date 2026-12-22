import { ArrowRight } from "@/components/icons";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * La franja de cifras del super admin (la analítica, spec 066, y «Cobros», spec 068): una sola tarjeta partida en
 * celdas, dos columnas en el celular y una por cifra desde `lg`; las líneas son el fondo entre celdas.
 */
export const FIGURE_GRID = "grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-foreground/10 ring-1 ring-foreground/10";
export const FIGURE_CELL = "flex min-w-0 flex-col gap-1 bg-card px-4 py-3.5 text-left";

interface FigureCellProps {
  label: string;
  /** La cifra a la vista; `spoken` es la que oye el lector de pantalla. */
  value: ReactNode;
  spoken: string;
  detail: ReactNode;
  onClick?: () => void;
  /** Lo que hace al tocarla, para el lector de pantalla. */
  action?: string;
  /** Si la celda filtra: marcada o no. Sin él, la celda lleva a otro sitio y muestra su flecha. */
  pressed?: boolean;
  /** En cero (Cobros, spec 069): la cifra va apagada, sin negrita, para que no compita con las que tienen algo. */
  empty?: boolean;
  className?: string;
}

export function FigureCell({ label, value, spoken, detail, onClick, action, pressed, empty, className }: FigureCellProps) {
  const content = (
    <>
      <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        {label}
        {onClick && pressed === undefined && (
          <ArrowRight className="size-3.5 text-ink opacity-70 transition-opacity group-hover:opacity-100" aria-hidden />
        )}
      </span>
      <span
        aria-hidden
        className={cn(
          "text-2xl leading-tight font-bold tracking-tight tabular-nums",
          empty && "text-lg leading-8 font-normal tracking-normal text-muted-foreground",
        )}
      >
        {value}
      </span>
      <span className="min-w-0 truncate text-xs text-muted-foreground tabular-nums">{detail}</span>
      <span className="sr-only">
        {spoken}
        {action && `. ${action}`}
      </span>
    </>
  );
  if (!onClick) return <div className={cn(FIGURE_CELL, className)}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        FIGURE_CELL,
        "group cursor-pointer transition-colors outline-none hover:bg-accent/40 focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50",
        pressed && "bg-accent shadow-[inset_0_-2px_0_0_var(--ink)] hover:bg-accent",
        className,
      )}
    >
      {content}
    </button>
  );
}
