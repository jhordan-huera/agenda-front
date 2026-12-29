import { ArrowDownRight, ArrowUpRight, Minus, Sparkles } from "@/components/icons";
import { cn } from "@/lib/utils";
import type { GrowthPair } from "@/types";
import { growthChange } from "../sales-lists";

const STYLES = {
  up: { icon: ArrowUpRight, className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  down: { icon: ArrowDownRight, className: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
  same: { icon: Minus, className: "bg-muted text-muted-foreground" },
  new: { icon: Sparkles, className: "bg-accent text-ink" },
};

/** Cómo cambió una cifra frente a los mismos días del mes pasado. `onHero`: sobre el degradado, con su color de texto. */
export function ChangeChip({ pair, onHero }: { pair: GrowthPair; onHero?: boolean }) {
  const { kind, percent } = growthChange(pair);
  const { icon: Icon, className } = STYLES[kind];
  const text = { up: `+${percent} %`, down: `${percent} %`, same: "igual", new: "nuevo" }[kind];
  const spoken = { up: `sube ${percent} %`, down: `baja ${Math.abs(percent)} %`, same: "igual", new: "nuevo" }[kind];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums",
        onHero ? "bg-hero-foreground/15 px-2.5 py-1 text-hero-foreground" : className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span aria-hidden>{text}</span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}
