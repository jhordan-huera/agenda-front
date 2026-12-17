import type { CSSProperties } from "react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalyticsSnapshot } from "@/types";
import { formatCount, formatRate } from "../analytics-format";
import { growDelay } from "../analytics-motion";
import { pieSlices } from "../analytics-period";
import { useAnalyticsChartColors } from "./analytics-chart-colors";

/**
 * «Citas por tipo» (spec 057; en barras, spec 066): cómo se reparten las citas del periodo entre los tipos de negocio,
 * sin las canceladas y sólo con los negocios activos, de más a menos. Como mucho 5 tipos con nombre y «Otros», en gris.
 * Cada barra lleva su cifra y su % a la vista: no necesita una tabla aparte.
 */
export function CategoryShareChart({ snapshot }: { snapshot: Pick<AnalyticsSnapshot, "businesses" | "categories"> }) {
  const { colors } = useAnalyticsChartColors();
  const active = snapshot.businesses.filter((business) => business.status === "active");
  const parts = pieSlices(
    snapshot.categories.map((category) => ({
      key: category.id ?? "sin-tipo",
      label: category.name,
      value: active.filter((business) => business.category.id === category.id).reduce((total, business) => total + business.appointments, 0),
    })),
  );
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const top = Math.max(1, ...parts.map((part) => part.value));
  const share = (value: number) => formatRate(total > 0 ? value / total : null);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Citas por tipo</CardTitle>
        <CardDescription>Sin las canceladas, de los negocios activos.</CardDescription>
        <CardAction className="text-right">
          <span className="block text-xl leading-none font-bold tabular-nums">{formatCount(total)}</span>
          <span className="text-xs text-muted-foreground">citas</span>
        </CardAction>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="flex h-40 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">Sin citas en este periodo</p>
        ) : (
          <ul
            className="space-y-2.5"
            role="img"
            aria-label={`Citas por tipo de negocio: ${parts.map((part) => `${part.label}, ${formatCount(part.value)} (${share(part.value)})`).join("; ")}. Total: ${formatCount(total)}.`}
          >
            {parts.map((part, index) => (
              <li key={part.key} aria-hidden>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate" title={part.label}>
                    {part.label}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    <span className="font-semibold">{formatCount(part.value)}</span>
                    <span className="ml-2 inline-block w-10 text-right text-xs text-muted-foreground">{share(part.value)}</span>
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-foreground/[0.07]">
                  <span
                    className="analytics-grow-x block h-full min-w-[3px] rounded-full"
                    style={{ width: `${(part.value / top) * 100}%`, backgroundColor: part.other ? colors.previous : colors.series, ["--delay" as string]: growDelay(index) } as CSSProperties}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
