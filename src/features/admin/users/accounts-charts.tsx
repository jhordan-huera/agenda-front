import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccountDays } from "@/hooks/queries/use-admin";
import { CHART_ANIMATION_MS, useChartEntrance } from "@/lib/chart-motion";
import { formatDate, plural } from "@/lib/format";
import type { AccountDay, AdminUserSummary, ISODate } from "@/types";
import { useAnalyticsChartColors } from "../analytics/charts/analytics-chart-colors";
import { ChartTable, TooltipBox } from "../chart-parts";
import { Panel } from "../overview/panel";
import { SplitBar } from "../split-bar";
import { byRole, daysSummary, MIN_DAYS } from "./accounts";

const shortDay = (date: ISODate) => formatDate(date, "d MMM").replace(".", "");

/** «Quiénes entran cada día» (spec 081): cuántas cuentas de los negocios usaron el panel. Se cuenta desde que se publicó. */
function DaysPanel({ today }: { today: ISODate }) {
  const days = useAccountDays();
  const gradient = useId();
  const { colors, axisTick } = useAnalyticsChartColors();
  const animate = useChartEntrance(!!days.data);
  const rows = days.data ?? [];
  const { average } = daysSummary(rows, today);

  function DayTooltip({ active, payload }: TooltipContentProps) {
    const day = payload?.[0]?.payload as AccountDay | undefined;
    if (!active || !day) return null;
    return <TooltipBox title={day.date === today ? "Hoy, hasta ahora" : shortDay(day.date)} lines={[{ label: "Cuentas", value: day.accounts, color: colors.series }]} />;
  }

  return (
    <Panel
      id="entran"
      title="Cuántas entran cada día"
      aside={rows.length >= MIN_DAYS && <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">{Math.round(average)} en promedio</span>}
    >
      {days.isPending ? (
        <Skeleton className="mt-4 h-44" />
      ) : days.isError ? (
        <p className="my-auto py-10 text-center text-muted-foreground">No se pudo cargar esta gráfica.</p>
      ) : rows.length < MIN_DAYS ? (
        <p className="my-auto py-10 text-center text-muted-foreground">
          Se empezó a contar hace poco{rows.length > 0 && `: hoy, ${plural(rows.at(-1)!.accounts, "cuenta", "cuentas")}`}. La gráfica sale con {MIN_DAYS} días.
        </p>
      ) : (
        <>
          <div className="mt-3 h-44" role="img" aria-label={`Cuentas que entraron cada día, del ${shortDay(rows[0].date)} a hoy: ${Math.round(average)} en promedio.`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                <defs>
                  <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={colors.series} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={colors.series} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={colors.grid} />
                <XAxis dataKey="date" tick={axisTick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={32} tickFormatter={shortDay} />
                <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={40} tickCount={4} />
                <Tooltip content={DayTooltip} cursor={{ stroke: colors.axis }} />
                <Area type="linear" dataKey="accounts" stroke={colors.series} strokeWidth={2} fill={`url(#${gradient})`} dot={false} activeDot={{ r: 4 }} isAnimationActive={animate} animationDuration={CHART_ANIMATION_MS} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <ChartTable head={["Día", "Cuentas"]} rows={rows.map((day) => [day.date === today ? "Hoy, hasta ahora" : shortDay(day.date), day.accounts])} />
        </>
      )}
    </Panel>
  );
}

export function AccountsCharts({ rows, today }: { rows: AdminUserSummary[]; today: ISODate }) {
  const { colors, steps } = useAnalyticsChartColors();
  const roles = byRole(rows);
  const tones = steps(roles.filter(({ key }) => key !== "none").length);
  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[1.5fr_1fr]">
      <DaysPanel today={today} />
      <Panel id="roles" title="Por rol">
        <SplitBar className="mt-4" parts={roles.map(({ key, label, count }, index) => ({ key, label, value: count, text: String(count), color: key === "none" ? colors.previous : tones[index] }))} />
      </Panel>
    </div>
  );
}
