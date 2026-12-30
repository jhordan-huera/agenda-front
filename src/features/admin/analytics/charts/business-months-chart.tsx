import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminAnalyticsMonths } from "@/hooks/queries/use-admin";
import type { AnalyticsMonth } from "@/types";
import { CHART_ANIMATION_MS, useChartEntrance } from "@/lib/chart-motion";
import { ChartTable, TooltipBox } from "../../chart-parts";
import { formatCount } from "../analytics-format";
import { monthLabel, shortMonth } from "../analytics-period";
import { useAnalyticsChartColors } from "./analytics-chart-colors";

const ACTIVE_DOT = { style: { stroke: "var(--card)" } };

interface Point {
  month: AnalyticsMonth;
  ready: boolean;
  partial: boolean;
  value: number | null;
  closed: number | null;
  current: number | null;
}

const pointTitle = (point: Pick<Point, "month" | "partial">) => `${monthLabel(point.month)}${point.partial ? ", hasta hoy" : ""}`;

/**
 * La hoja de un negocio (spec 057, RF-021): sus citas (sin las canceladas) de los últimos 12 meses, en una línea. El
 * mes en curso va punteado y dice «hasta hoy»; un mes sin preparar queda sin punto. Igual en 30 días, 90 días o un mes.
 * Sin los meses (falla `/months`), no sale.
 */
export function BusinessMonthsChart({ businessId }: { businessId: string }) {
  const months = useAdminAnalyticsMonths();
  const animate = useChartEntrance(!!months.data);
  const { colors, axisTick } = useAnalyticsChartColors();
  if (months.isError) return null;
  if (!months.data) return <Skeleton className="h-36 rounded-lg" />;

  const series = months.data.series;
  const lastClosed = series.findLastIndex((point) => point.status === "ready" && !point.partial);
  const data: Point[] = series.map((point, index) => {
    const ready = point.status === "ready";
    const value = ready ? (point.businesses[businessId] ?? 0) : null;
    return {
      month: point.month,
      ready,
      partial: point.partial,
      value,
      closed: point.partial ? null : value,
      // El tramo punteado: del último mes cerrado (si es el anterior) al mes en curso.
      current: point.partial || (index === lastClosed && series[index + 1]?.partial) ? value : null,
    };
  });

  function MonthTooltip({ active, payload }: TooltipContentProps) {
    const point = payload?.[0]?.payload as Point | undefined;
    if (!active || !point) return null;
    return (
      <TooltipBox
        title={pointTitle(point)}
        lines={[point.ready ? { label: "Citas", value: formatCount(point.value ?? 0), color: colors.series } : { label: "Sin preparar", value: "—", color: colors.previous }]}
      />
    );
  }

  const ready = data.filter((point) => point.ready);
  return (
    <div className="space-y-2">
      <div
        className="h-36"
        role="img"
        aria-label={`Citas por mes: ${ready.map((point) => `${pointTitle(point)}, ${formatCount(point.value ?? 0)}`).join("; ")}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -4 }}>
            <CartesianGrid vertical={false} stroke={colors.grid} />
            <XAxis
              dataKey="month"
              tick={axisTick}
              tickFormatter={(month: string) => shortMonth(month)}
              tickLine={false}
              axisLine={{ stroke: colors.axis }}
              interval="preserveStartEnd"
              minTickGap={6}
            />
            <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={36} tickCount={3} tickFormatter={formatCount} />
            <Tooltip content={MonthTooltip} cursor={{ stroke: colors.axis }} />
            <Line
              dataKey="current"
              stroke={colors.series}
              strokeWidth={2}
              strokeDasharray="4 4"
              strokeOpacity={0.7}
              dot={{ r: 3, fill: colors.series, fillOpacity: 0.5, strokeWidth: 0 }}
              activeDot={ACTIVE_DOT}
              isAnimationActive={animate}
              animationDuration={CHART_ANIMATION_MS}
            />
            <Line
              dataKey="closed"
              stroke={colors.series}
              strokeWidth={2}
              dot={{ r: 3, fill: colors.series, strokeWidth: 0 }}
              activeDot={ACTIVE_DOT}
              isAnimationActive={animate}
              animationDuration={CHART_ANIMATION_MS}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ChartTable head={["Mes", "Citas"]} rows={data.map((point) => [pointTitle(point), point.ready ? formatCount(point.value ?? 0) : "Sin preparar"])} />
    </div>
  );
}
