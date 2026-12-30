import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { CHART_ANIMATION_MS, useChartEntrance } from "@/lib/chart-motion";
import { capitalize, formatDate } from "@/lib/format";
import type { ActivityDay, ISODate, PlatformStats } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { ChartLegend, ChartTable, TooltipBox } from "../chart-parts";
import { Panel } from "../overview/panel";
import { joinDays, type DayTotals } from "./days";

/** «Últimos 14 días» (spec 081): las acciones, los emails y lo que falló cada día, en una columna. */
export function DaysPanel({ days, emails, today }: { days: ActivityDay[]; emails: PlatformStats["health"]["emailsByDay"]; today: ISODate }) {
  const { colors, axisTick } = useAdminChartColors();
  const animate = useChartEntrance();
  const rows = joinDays(days, emails);
  const name = (date: ISODate) => (date === today ? "Hoy" : capitalize(formatDate(date, "EEEE d 'de' MMMM")));
  const total = (pick: (row: DayTotals) => number) => rows.reduce((sum, row) => sum + pick(row), 0);

  function DayTooltip({ active, payload }: TooltipContentProps) {
    const row = payload?.[0]?.payload as DayTotals | undefined;
    if (!active || !row) return null;
    return (
      <TooltipBox
        title={name(row.date)}
        lines={[
          { label: "Acciones", value: row.actions, color: colors.series },
          { label: "Emails", value: row.emails, color: colors.soft },
          { label: "Emails fallidos", value: row.failedEmails, color: colors.failed },
          { label: "Intentos fallidos", value: row.failedLogins, color: colors.failed },
        ]}
      />
    );
  }

  const legend = (
    <ChartLegend
      items={[
        { label: "Acciones", color: colors.series, square: true },
        { label: "Emails", color: colors.soft, square: true },
        { label: "Fallos", color: colors.failed, square: true },
      ]}
    />
  );

  return (
    <Panel id="dias" title="Últimos 14 días" aside={<div className="hidden sm:block">{legend}</div>}>
      <div className="mt-1 sm:hidden">{legend}</div>
      <div
        className="mt-3 h-44 sm:h-48"
        role="img"
        aria-label={`En 14 días: ${total((row) => row.actions)} acciones, ${total((row) => row.emails)} emails y ${total((row) => row.failures)} fallos.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: -12 }}>
            <CartesianGrid vertical={false} stroke={colors.grid} />
            <XAxis
              dataKey="date"
              tick={axisTick}
              tickLine={false}
              axisLine={{ stroke: colors.axis }}
              interval="preserveStartEnd"
              minTickGap={6}
              tickFormatter={(date: ISODate) => (date === today ? "hoy" : formatDate(date, "d"))}
            />
            <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={40} tickCount={4} />
            <Tooltip content={DayTooltip} cursor={{ fill: colors.cursor }} />
            <Bar dataKey="actions" stackId="dia" fill={colors.series} maxBarSize={44} isAnimationActive={animate} animationDuration={CHART_ANIMATION_MS} />
            <Bar dataKey="emails" stackId="dia" fill={colors.soft} maxBarSize={44} isAnimationActive={animate} animationDuration={CHART_ANIMATION_MS} />
            <Bar dataKey="failures" stackId="dia" fill={colors.failed} radius={[3, 3, 0, 0]} maxBarSize={44} isAnimationActive={animate} animationDuration={CHART_ANIMATION_MS} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2">
        <ChartTable
          head={["Día", "Acciones", "Emails", "Emails fallidos", "Intentos fallidos"]}
          rows={rows.toReversed().map((row) => [name(row.date), row.actions, row.emails, row.failedEmails, row.failedLogins])}
        />
      </div>
    </Panel>
  );
}
