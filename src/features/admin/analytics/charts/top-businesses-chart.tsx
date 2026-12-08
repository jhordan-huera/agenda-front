import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalyticsSnapshot, BusinessAnalytics } from "@/types";
import { ChartLegend, ChartTable, TooltipBox } from "../../chart-parts";
import { formatCount } from "../analytics-format";
import { shortMonth } from "../analytics-period";
import { useAnalyticsChartColors } from "./analytics-chart-colors";
import { PickLayer } from "./chart-pick";
import { useChartPick } from "./use-chart-pick";

const TOP = 10;
/** Lo que cabe del nombre al lado de la barra; el nombre entero va en la ayuda y en la tabla. */
const NAME_CHARS = 16;
const ROW_HEIGHT = 34;

const shortName = (name: string) => (name.length > NAME_CHARS ? `${name.slice(0, NAME_CHARS - 1).trimEnd()}…` : name);

/** Los nombres de las dos barras: «nov» y «oct» con un mes, o «Últimos 30 días» y «Los 30 anteriores». */
function periodNames(snapshot: Pick<AnalyticsSnapshot, "month" | "periodDays">): [string, string] {
  const month = snapshot.month;
  if (!month) return [`Últimos ${snapshot.periodDays} días`, `Los ${snapshot.periodDays} anteriores`];
  const previous = shortMonth(month.previousFrom.slice(0, 7));
  return [`${shortMonth(month.month)}${month.partial ? " (hasta hoy)" : ""}`, month.partial ? `${previous} (mismos días)` : previous];
}

/**
 * «Comparar» (spec 057, RF-017): los 10 negocios con más citas de las filas filtradas, cada uno con su periodo anterior
 * en gris al lado. Tocar una barra abre su hoja.
 */
export function TopBusinessesChart({
  snapshot,
  rows,
  onOpen,
}: {
  snapshot: Pick<AnalyticsSnapshot, "month" | "periodDays">;
  /** Las filas que dejan los filtros. */
  rows: BusinessAnalytics[];
  onOpen: (business: BusinessAnalytics) => void;
}) {
  const { colors, axisTick } = useAnalyticsChartColors();
  const [current, previous] = periodNames(snapshot);
  const top = [...rows]
    .filter((business) => business.appointments > 0 || business.previousAppointments > 0)
    .sort((a, b) => b.appointments - a.appointments || b.previousAppointments - a.previousAppointments || a.name.localeCompare(b.name, "es"))
    .slice(0, TOP);
  const data = top.map((business) => ({ id: business.id, name: business.name, current: business.appointments, previous: business.previousAppointments }));

  function TopTooltip({ active, payload }: TooltipContentProps) {
    const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
    if (!active || !point) return null;
    return (
      <TooltipBox
        title={point.name}
        lines={[
          { label: current, value: formatCount(point.current), color: colors.series },
          { label: previous, value: formatCount(point.previous), color: colors.previous },
        ]}
      />
    );
  }

  // Tocar la fila de un negocio (su barra, el hueco o su nombre) abre su hoja.
  const pick = useChartPick<string>((id) => {
    const business = top.find((candidate) => candidate.id === id);
    if (business) onOpen(business);
  });
  const nameOf = (id: string) => shortName(data.find((point) => point.id === id)?.name ?? "");

  return (
    <Card>
      <CardHeader className="gap-3">
        <div>
          <CardTitle>Los {TOP} con más citas</CardTitle>
          <CardDescription>Sin las canceladas, con los filtros de arriba. Toca uno para ver su detalle.</CardDescription>
        </div>
        <ChartLegend
          items={[
            { label: current, color: colors.series, square: true },
            { label: previous, color: colors.previous, square: true },
          ]}
        />
      </CardHeader>
      <CardContent className="space-y-3">
        {data.length === 0 ? (
          <p className="flex h-24 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">Sin citas en este periodo</p>
        ) : (
          <div
            className="cursor-pointer"
            onClick={pick.onClick}
            style={{ height: data.length * ROW_HEIGHT + 32 }}
            role="img"
            aria-label={`Los ${data.length} negocios con más citas: ${data.map((point) => `${point.name}, ${formatCount(point.current)} (antes ${formatCount(point.previous)})`).join("; ")}.`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 0, right: 12, bottom: 0, left: 0 }}
                barGap={2}
                barCategoryGap="22%"
              >
                <CartesianGrid horizontal={false} stroke={colors.grid} />
                <PickLayer register={pick.register} axis="y" />
                <XAxis type="number" allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} tickFormatter={formatCount} />
                <YAxis
                  type="category"
                  dataKey="id"
                  width={128}
                  tickLine={false}
                  axisLine={{ stroke: colors.axis }}
                  tick={axisTick}
                  tickFormatter={nameOf}
                  interval={0}
                />
                <Tooltip content={TopTooltip} cursor={{ fill: colors.cursor }} />
                <Bar dataKey="current" fill={colors.series} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false} />
                <Bar dataKey="previous" fill={colors.previous} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <ChartTable
          head={["Negocio", current, previous]}
          rows={data.map((point) => [point.name, formatCount(point.current), formatCount(point.previous)])}
        />
      </CardContent>
    </Card>
  );
}
