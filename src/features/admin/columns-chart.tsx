import { cn } from "@/lib/utils";
import { useAdminChartColors } from "./admin-chart-colors";

export interface ChartColumn {
  key: string;
  /** Debajo: el mes o la semana. */
  label: string;
  /** El mismo, más corto, para donde no cabe. */
  shortLabel?: string;
  value: number;
  /** Encima, ya con su forma («$146»). */
  text: string;
  /** Todo lo que dice la columna, para el lector de pantalla. */
  spoken: string;
  /** Una parte de `value`, más intensa y desde la base. Con ella, ninguna columna se resalta por ser la actual. */
  part?: number;
}

interface ColumnsChartProps {
  columns: ChartColumn[];
  onHero?: boolean;
  /** La que va en el color lleno; sin decirla, la última. */
  strong?: string;
  className?: string;
}

/**
 * Unas pocas columnas con su cifra encima (specs 080 y 081): la última, que suele ser la actual, va en el color lleno. Las cifras están escritas, así
 * que no necesita ejes ni tabla. `onHero`: sobre el degradado del panel.
 */
export function ColumnsChart({ columns, onHero, strong: strongKey, className }: ColumnsChartProps) {
  const { colors } = useAdminChartColors();
  const max = Math.max(...columns.map(({ value }) => value), 1);
  const [strong, soft] = onHero ? ["var(--hero-foreground)", "color-mix(in oklab, var(--hero-foreground) 38%, transparent)"] : [colors.series, colors.soft];
  const quiet = onHero ? "text-hero-foreground/85" : "text-muted-foreground";
  return (
    <ul className={cn("@container grid min-h-44 flex-1 auto-cols-fr grid-flow-col", className)}>
      {columns.map(({ key, label, shortLabel, value, text, spoken, part }, index) => {
        const current = strongKey === undefined ? index === columns.length - 1 : key === strongKey;
        return (
          <li key={key} className="flex min-w-0 flex-col items-center">
            <span className="sr-only">{spoken}</span>
            <span aria-hidden className={cn("flex w-full flex-1 flex-col items-center justify-end border-b", onHero && "border-hero-foreground/30")}>
              <span className={cn("mb-1 text-[0.6875rem] whitespace-nowrap tabular-nums", current ? "font-bold" : quiet)}>{text}</span>
              {/* La altura es una parte de lo que queda sobre la columna (1,5rem para su cifra). */}
              <span
                className="panel-grow-y flex w-3/5 max-w-9 flex-col justify-end overflow-hidden rounded-t-[4px]"
                style={{ height: value > 0 ? `max(3px, calc((100% - 1.5rem) * ${value / max}))` : 0, backgroundColor: current && part === undefined ? strong : soft }}
              >
                {part !== undefined && value > 0 && <span style={{ height: `${(part / value) * 100}%`, backgroundColor: strong }} />}
              </span>
            </span>
            <span aria-hidden className={cn("mt-1.5 text-xs whitespace-nowrap", current ? "font-semibold" : quiet)}>
              {shortLabel ? (
                <>
                  <span className="@max-[18rem]:hidden">{label}</span>
                  <span className="text-[0.625rem] @[18rem]:hidden">{shortLabel}</span>
                </>
              ) : (
                label
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
