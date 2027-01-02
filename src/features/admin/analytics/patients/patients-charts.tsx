import { useId, type ReactNode } from "react";
import { Area, Bar, CartesianGrid, Cell, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AnalyticsMonth, PatientsFigures, PatientsMonth } from "@/types";
import { ChartLegend, TooltipBox } from "../../chart-parts";
import { formatCount, formatRate } from "../analytics-format";
import { CHART_ANIMATION_MS, growDelay, useChartAnimation } from "../analytics-motion";
import { monthLabel, shortMonth } from "../analytics-period";
import { useAnalyticsChartColors } from "../charts/analytics-chart-colors";
import { averageOf, share, topServices, type FunnelStep } from "./patients-view";

/** Las gráficas de «Pacientes e ingresos» (spec 084). Se mueven sólo al abrir la pestaña, como las demás de la analítica. */

const ACTIVE_DOT = { style: { stroke: "var(--card)" } };
/** El mes en curso, más claro: todavía crece. */
const PARTIAL_OPACITY = 0.5;
const NEW_OPACITY = 0.45;
const BAR = { maxBarSize: 36, animationDuration: CHART_ANIMATION_MS };

interface MonthsProps {
  months: PatientsMonth[];
  /** El mes en curso, para decir «hasta hoy». */
  current: AnalyticsMonth;
  currency: string;
}

export function ChartCard({ title, description, legend, children, className }: { title: string; description: string; legend?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("h-full min-w-0", className)}>
      <CardHeader className="gap-2">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {legend}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">{children}</CardContent>
    </Card>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="my-auto rounded-lg border border-dashed px-4 py-12 text-center text-sm text-muted-foreground">{children}</p>
);

const monthTitle = (month: AnalyticsMonth, current: AnalyticsMonth) => `${monthLabel(month)}${month === current ? ", hasta hoy" : ""}`;
/** «$1.250» en el eje, sin decimales. */
const axisMoney = (value: number, currency: string) => formatCurrency(Math.round(value), currency);

type Lines = (row: PatientsMonth) => { label: string; value: ReactNode; color: string }[];

/** Lo común a las gráficas por mes: los ejes, la cuadrícula, la ayuda y el resumen para el lector de pantalla. */
function MonthsChart({ months, current, currency, money, lines, spoken, children }: MonthsProps & { money?: boolean; lines: Lines; spoken: (row: PatientsMonth) => string; children: ReactNode }) {
  const { colors, axisTick } = useAnalyticsChartColors();
  function MonthTooltip({ active, payload }: TooltipContentProps) {
    const row = payload?.[0]?.payload as PatientsMonth | undefined;
    return active && row ? <TooltipBox title={monthTitle(row.month, current)} lines={lines(row)} /> : null;
  }
  return (
    <div className="h-56" role="img" aria-label={months.map((row) => `${monthTitle(row.month, current)}: ${spoken(row)}`).join("; ")}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={months} margin={{ top: 20, right: 12, bottom: 0, left: money ? 0 : -8 }}>
          <CartesianGrid vertical={false} stroke={colors.grid} />
          <XAxis dataKey="month" tick={axisTick} tickFormatter={(month: string) => shortMonth(month)} tickLine={false} axisLine={{ stroke: colors.axis }} interval="preserveStartEnd" minTickGap={4} scale="band" />
          <YAxis
            allowDecimals={false}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            width={money ? 60 : 40}
            tickCount={4}
            tickFormatter={(value: number) => (money ? axisMoney(value, currency) : formatCount(value))}
          />
          <Tooltip content={MonthTooltip} cursor={{ fill: colors.cursor }} />
          {children}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

const cells = (months: PatientsMonth[], current: AnalyticsMonth, color: string, opacity = 1) =>
  months.map((row) => <Cell key={row.month} fill={color} fillOpacity={opacity * (row.month === current ? PARTIAL_OPACITY : 1)} />);

/** Con muchos meses las cifras sobre las barras se pisan: quedan en la ayuda. */
const labelled = (months: PatientsMonth[]) => months.length <= 6;

/** Los registrados: el total que crece (área) y los que se sumaron cada mes (columnas). */
export function RegisteredChart(props: MonthsProps) {
  const { months, current } = props;
  const gradient = useId();
  const { colors } = useAnalyticsChartColors();
  const animate = useChartAnimation();
  // Lo nuevo, más suave que el total.
  const soft = `color-mix(in srgb, ${colors.series} ${NEW_OPACITY * 100}%, transparent)`;
  return (
    <ChartCard
      title="Pacientes registrados"
      description="El total, mes a mes, y los que se sumaron en cada uno."
      legend={
        <ChartLegend
          items={[
            { label: "Total", color: colors.series },
            { label: "Nuevos", color: soft, square: true },
          ]}
        />
      }
    >
      <MonthsChart
        {...props}
        lines={(row) => [
          { label: "Total", value: formatCount(row.totalRegistered), color: colors.series },
          { label: "Nuevos", value: formatCount(row.registered), color: soft },
        ]}
        spoken={(row) => `${row.totalRegistered} en total, ${row.registered} nuevos`}
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colors.series} stopOpacity={0.3} />
            <stop offset="100%" stopColor={colors.series} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <Bar dataKey="registered" radius={[4, 4, 0, 0]} isAnimationActive={animate} {...BAR}>
          {cells(months, current, colors.series, NEW_OPACITY)}
        </Bar>
        <Area
          type="linear"
          dataKey="totalRegistered"
          stroke={colors.series}
          strokeWidth={2.5}
          fill={`url(#${gradient})`}
          dot={{ r: 3.5, fill: colors.series, fillOpacity: 1, strokeWidth: 0 }}
          activeDot={ACTIVE_DOT}
          isAnimationActive={animate}
          animationDuration={CHART_ANIMATION_MS}
        >
          {labelled(months) && <LabelList dataKey="totalRegistered" position="top" offset={8} fontSize={11} fontWeight={600} fill="var(--foreground)" />}
        </Area>
      </MonthsChart>
    </ChartCard>
  );
}

/** Los atendidos de cada mes: los que venían por primera vez y los que ya habían venido, apilados. */
export function VisitorsChart(props: MonthsProps) {
  const { months, current } = props;
  const { steps } = useAnalyticsChartColors();
  const animate = useChartAnimation();
  const [returning, , first] = steps(3);
  return (
    <ChartCard
      title="Quiénes vinieron cada mes"
      description="Pacientes atendidos, una vez cada uno por mes."
      legend={
        <ChartLegend
          items={[
            { label: "Ya habían venido", color: returning, square: true },
            { label: "Por primera vez", color: first, square: true },
          ]}
        />
      }
    >
      <MonthsChart
        {...props}
        lines={(row) => [
          { label: "Ya habían venido", value: formatCount(row.returning), color: returning },
          { label: "Por primera vez", value: formatCount(row.firstTime), color: first },
          { label: "Total", value: formatCount(row.returning + row.firstTime), color: "transparent" },
        ]}
        spoken={(row) => `${row.returning} ya habían venido y ${row.firstTime} por primera vez`}
      >
        <Bar dataKey="returning" stackId="visitors" isAnimationActive={animate} {...BAR}>
          {cells(months, current, returning)}
        </Bar>
        <Bar dataKey="firstTime" stackId="visitors" radius={[4, 4, 0, 0]} isAnimationActive={animate} {...BAR}>
          {cells(months, current, first)}
        </Bar>
      </MonthsChart>
    </ChartCard>
  );
}

const moneyLines =
  (currency: string, color: string): Lines =>
  (row) => {
    const average = averageOf(row);
    return [
      { label: "Ganado", value: formatCurrency(row.revenue, currency), color },
      { label: "Por cita", value: average === null ? "—" : formatCurrency(average, currency), color: "transparent" },
      { label: "Citas atendidas", value: formatCount(row.completed), color: "transparent" },
    ];
  };

/** Lo ganado cada mes, en columnas. */
export function RevenueChart(props: MonthsProps) {
  const { months, current, currency } = props;
  const { colors } = useAnalyticsChartColors();
  const animate = useChartAnimation();
  return (
    <ChartCard title="Ganado por mes" description="El precio de las citas atendidas.">
      <MonthsChart {...props} money lines={moneyLines(currency, colors.series)} spoken={(row) => `${formatCurrency(row.revenue, currency)} en ${plural(row.completed, "cita", "citas")}`}>
        <Bar dataKey="revenue" radius={[4, 4, 0, 0]} isAnimationActive={animate} {...BAR}>
          {cells(months, current, colors.series)}
          {labelled(months) && (
            <LabelList dataKey="revenue" position="top" fontSize={11} fontWeight={600} fill="var(--foreground)" formatter={(value: unknown) => axisMoney(Number(value), currency)} />
          )}
        </Bar>
      </MonthsChart>
    </ChartCard>
  );
}

/** Lo ganado por cita cada mes, en una línea; un mes sin citas atendidas queda sin punto. */
export function AverageChart(props: MonthsProps & { average: number | null }) {
  const { months, currency, average } = props;
  const { colors } = useAnalyticsChartColors();
  const animate = useChartAnimation();
  const data = months.map((row) => ({ ...row, average: averageOf(row) }));
  return (
    <ChartCard
      title="Ganado por cita"
      description={average === null ? "Lo que deja cada cita atendida, en promedio." : `En promedio, ${formatCurrency(average, currency)} por cita atendida.`}
    >
      <MonthsChart {...props} months={data} money lines={moneyLines(currency, colors.series)} spoken={(row) => `${formatCurrency(averageOf(row) ?? 0, currency)} por cita`}>
        <Line
          type="linear"
          dataKey="average"
          stroke={colors.series}
          strokeWidth={2.5}
          dot={{ r: 4, fill: colors.series, strokeWidth: 0 }}
          activeDot={ACTIVE_DOT}
          isAnimationActive={animate}
          animationDuration={CHART_ANIMATION_MS}
        >
          {labelled(months) && (
            <LabelList dataKey="average" position="top" offset={9} fontSize={11} fontWeight={600} fill="var(--foreground)" formatter={(value: unknown) => (value == null ? "" : axisMoney(Number(value), currency))} />
          )}
        </Line>
      </MonthsChart>
    </ChartCard>
  );
}

/** Lo que gana cada servicio, en barras con su cifra. */
export function ServicesCard({ services, currency }: { services: PatientsFigures["services"]; currency: string }) {
  const rows = topServices(services);
  const max = Math.max(1, ...rows.map((row) => row.revenue));
  return (
    <ChartCard title="Ganado por servicio" description="Lo que dejaron sus citas atendidas.">
      {rows.length === 0 ? (
        <Empty>Sin citas atendidas en este periodo.</Empty>
      ) : (
        <ul className="my-auto space-y-3">
          {rows.map((row, index) => (
            <li key={row.name}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 font-medium [overflow-wrap:anywhere] first-letter:uppercase">{row.name === row.name.toUpperCase() ? row.name.toLowerCase() : row.name}</span>
                <span className="font-semibold tabular-nums">{formatCurrency(row.revenue, currency)}</span>
              </div>
              <div aria-hidden className="mt-1 h-2 rounded-full bg-muted">
                <div className={cn("panel-grow-x h-full rounded-full", row.name === "Otros" ? "bg-muted-foreground/40" : "bg-primary")} style={{ width: `${(row.revenue / max) * 100}%`, ["--delay" as string]: growDelay(index) }} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {plural(row.completed, "cita", "citas")} · {formatCurrency(averageOf(row) ?? 0, currency)} por cita
              </p>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

/** El embudo: cada paso, del ancho de su parte del primero. */
export function FunnelCard({ steps }: { steps: FunnelStep[] }) {
  const { steps: tones } = useAnalyticsChartColors();
  const colors = tones(steps.length);
  const first = steps[0].value;
  return (
    <ChartCard title="Cuántos se quedan" description={`De cada paso al siguiente, desde los ${steps[0].label.toLowerCase()}.`}>
      {first === 0 ? (
        <Empty>Todavía no hay pacientes que contar.</Empty>
      ) : (
        <ol className="my-auto space-y-3">
          {steps.map((step, index) => (
            <li key={step.label}>
              <p className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{step.label}</span>
                <span className="whitespace-nowrap tabular-nums">
                  <span className="font-semibold">{formatCount(step.value)}</span>
                  {index > 0 && <span className="text-muted-foreground"> · {formatRate(share(step.value, first))}</span>}
                </span>
              </p>
              <div aria-hidden className="mt-1 flex h-9 justify-center rounded-lg bg-muted/50">
                <div
                  className="panel-pop h-full rounded-lg"
                  style={{ width: `${(step.value / first) * 100}%`, backgroundColor: colors[index], ["--delay" as string]: `${index * 90}ms` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </ChartCard>
  );
}

const VISITS = ["1 vez", "2 o 3", "4 a 9", "10 o más"];

/** Cuántas veces vino cada paciente, en cuatro columnas. */
export function VisitsCard({ visits }: { visits: PatientsFigures["visits"] }) {
  const max = Math.max(...visits);
  const all = visits.reduce((sum, value) => sum + value, 0);
  return (
    <ChartCard title="Cuántas veces vinieron" description="Pacientes, según sus citas atendidas.">
      {all === 0 ? (
        <Empty>Sin citas atendidas en este periodo.</Empty>
      ) : (
        <ul className="grid min-h-56 flex-1 grid-cols-4 gap-2 sm:gap-4">
          {visits.map((value, index) => (
            <li key={VISITS[index]} className="flex min-w-0 flex-col text-center">
              <div className="flex flex-1 flex-col justify-end">
                <p className="text-sm font-semibold tabular-nums">
                  {value}
                  <span className="sr-only"> pacientes, {VISITS[index]}</span>
                </p>
                <div aria-hidden className="relative mt-1 h-0 min-h-0" style={{ flexGrow: value / max, flexBasis: 0 }}>
                  <div className="panel-grow-y absolute inset-0 mx-auto max-w-20 rounded-t-md bg-primary" style={{ ["--delay" as string]: growDelay(index) }} />
                </div>
              </div>
              <p aria-hidden className="border-t pt-1.5 text-xs text-muted-foreground">
                {VISITS[index]}
              </p>
              <p aria-hidden className="text-xs text-muted-foreground tabular-nums">
                {formatRate(share(value, all))}
              </p>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
