import type { AppIcon } from "@/components/icons";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";

export type StatTone = "default" | "success" | "warning" | "danger";

const TONES: Record<StatTone, string> = {
  default: "bg-accent text-ink",
  success: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  warning: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  danger: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
};

export interface StatItem {
  label: string;
  value: ReactNode;
  icon: AppIcon;
  /** Una línea debajo de la cifra (p. ej. «de 20 en su plan»). */
  hint?: ReactNode;
  /** Color del ícono: el de la marca o uno de estado (siempre acompañado del texto). */
  tone?: StatTone;
}

/** Una cifra del panel de plataforma con su ícono (spec 007): al lado si cabe; en una tarjeta angosta, arriba. */
export function StatCard({ label, value, icon: Icon, hint, tone = "default" }: StatItem) {
  return (
    <div className="panel-rise @container min-w-0 rounded-xl bg-card p-3.5 ring-1 ring-foreground/10 sm:p-4">
      <div className="flex flex-col items-start gap-2 @[12rem]:flex-row @[12rem]:gap-3">
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg sm:size-10", TONES[tone])} aria-hidden>
          <Icon className="size-[18px] sm:size-5" />
        </span>
        <div className="max-w-full min-w-0">
          <p className="text-[0.8125rem] leading-tight text-muted-foreground sm:text-sm">{label}</p>
          <p className="mt-0.5 text-2xl leading-tight font-extrabold tracking-tight tabular-nums">
            <CountUp>{value}</CountUp>
          </p>
          {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
        </div>
      </div>
    </div>
  );
}

/**
 * La fila de cifras bajo el encabezado: 2 columnas en el celular y 4 (o 3) en pantallas anchas. Con 3
 * cifras, en el celular la última ocupa el ancho entero.
 */
export function StatGrid({ items, loading, count = 4 }: { items: StatItem[]; loading?: boolean; count?: number }) {
  const three = (loading ? count : items.length) === 3;
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-3",
        three ? "sm:grid-cols-3 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1" : "lg:grid-cols-4",
      )}
    >
      {loading
        ? Array.from({ length: count }, (_, index) => <Skeleton key={index} className="h-[132px] rounded-xl sm:h-[78px]" />)
        : items.map((item) => <StatCard key={item.label} {...item} />)}
    </div>
  );
}
