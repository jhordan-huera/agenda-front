import { useId, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { CHART_ANIMATION_MS, useChartEntrance } from "@/lib/chart-motion";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AnalyticsSnapshot } from "@/types";
import { ChartTable, TooltipBox } from "../../chart-parts";
import { ChangeChip } from "../../overview/change-chip";
import { HERO_CARD, HeroSwitch } from "../../overview/hero";
import { dayPeak, dayRows, daysOf, pairOf, type DayMetric, type DayRow } from "../analytics-days";
import { formatCount } from "../analytics-format";
import { platformKpis } from "../analytics-view";
import { useAnalyticsChartColors } from "./analytics-chart-colors";

const METRICS: { value: DayMetric; short: string; label: string }[] = [
  { value: "appointments", short: "Citas", label: "Citas" },
  { value: "revenue", short: "Ingresos", label: "Ingresos estimados" },
];
/** El texto del degradado: Recharts lo lleva en atributos SVG, que aceptan las variables. */
const TEXT = "var(--hero-foreground)";
const TICK = { fontSize: 11, fill: TEXT, fillOpacity: 0.85 };
const DOT = { r: 5, fill: TEXT, stroke: "var(--hero)", strokeWidth: 2.5 };

/** «7,3», o «12» sin decimales. */
const formatDecimal = (value: number) => (Math.round(value * 10) / 10).toString().replace(".", ",");

/** La tarjeta grande de la analítica (spec 081): las citas o los ingresos de cada día, frente al periodo anterior (punteado). */
export function DaysHero({ snapshot, className }: { snapshot: AnalyticsSnapshot; className?: string }) {
  const gradient = useId();
  const animate = useChartEntrance();
  const { colors } = useAnalyticsChartColors();
  const [chosen, setChosen] = useState<DayMetric>("appointments");
  const kpis = platformKpis(snapshot);
  // En varias monedas los ingresos no se suman.
  const oneCurrency = kpis.currencies.length <= 1;
  const currency = kpis.currencies[0];
  const metric = oneCurrency ? chosen : "appointments";
  const money = metric === "revenue";
  const days = daysOf(snapshot);
  const rows = days ? dayRows(days, metric, snapshot.from) : [];
  const { average, peak } = dayPeak(rows);
  const total = money ? formatCurrency(kpis.estimatedRevenue, currency) : formatCount(kpis.appointments);
  const text = (value: number) => (money ? formatCurrency(value, currency) : formatCount(value));

  function DayTooltip({ active, payload }: TooltipContentProps) {
    const row = payload?.[0]?.payload as DayRow | undefined;
    if (!active || !row) return null;
    return (
      <TooltipBox
        title={row.label}
        lines={[
          { label: money ? "Ingresos" : "Citas", value: text(row.current), color: colors.series },
          ...(row.previous === null ? [] : [{ label: "Periodo anterior", value: text(row.previous), color: colors.previous }]),
        ]}
      />
    );
  }

  return (
    <section aria-labelledby="days-title" className={cn(HERO_CARD, className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 id="days-title" className="text-sm font-medium">
            {money ? "Ingresos estimados por día" : "Citas por día"}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="text-3xl leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:text-4xl">{money || !days ? total : formatDecimal(average)}</span>
            {money && days ? <ChangeChip pair={pairOf(days, "revenue")} onHero /> : days && <span className="text-sm font-medium">en promedio</span>}
          </p>
          <p className="mt-2 text-xs text-hero-foreground/85">
            {money ? `Cobrado: ${formatCurrency(kpis.collected, currency)}` : peak ? `El día con más: ${text(peak.current)}, el ${peak.label}` : "Sin citas en este periodo"}
            {!oneCurrency && `. Ingresos en ${kpis.currencies.join(", ")}: no se suman`}
          </p>
        </div>
        {oneCurrency && <HeroSwitch label="Qué cifra mirar" options={METRICS} value={metric} onChange={setChosen} />}
      </div>

      {!days ? (
        <p className="my-auto py-14 text-center text-sm text-hero-foreground/85">Los días salen con la próxima preparación.</p>
      ) : (
        <>
          <div
            className="mt-3 h-44 sm:h-52"
            role="img"
            aria-label={`${money ? "Ingresos estimados" : "Citas"} de cada día, del ${rows[0]?.label} al ${rows.at(-1)?.label}: ${total} en total.`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rows} margin={{ top: 8, right: 10, bottom: 0, left: money ? 0 : -8 }}>
                <defs>
                  <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={TEXT} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={TEXT} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={TEXT} strokeOpacity={0.18} />
                <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={36} />
                <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} width={money ? 48 : 40} tickCount={5} tickFormatter={(value: number) => (money ? `$${formatCount(value)}` : formatCount(value))} />
                <Tooltip content={DayTooltip} cursor={{ stroke: TEXT, strokeOpacity: 0.5 }} />
                <Line type="linear" dataKey="previous" stroke={TEXT} strokeOpacity={0.6} strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={{ ...DOT, r: 4 }} isAnimationActive={animate} animationDuration={CHART_ANIMATION_MS} />
                <Area
                  type="linear"
                  dataKey="current"
                  stroke={TEXT}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  fill={`url(#${gradient})`}
                  activeDot={DOT}
                  isAnimationActive={animate}
                  animationDuration={CHART_ANIMATION_MS}
                  dot={({ key, cx, cy, index }) => (index === rows.length - 1 && cy != null ? <circle key={key} cx={cx} cy={cy} {...DOT} className={animate ? "panel-dot" : undefined} /> : <g key={key} />)}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-hero-foreground/90">
            <li className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-[3px] border-hero-foreground" aria-hidden /> Este periodo
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-[3px] border-dashed border-hero-foreground/60" aria-hidden /> El anterior
            </li>
          </ul>
          <ChartTable
            onHero
            head={["Día", money ? "Ingresos" : "Citas", "Periodo anterior"]}
            rows={rows.map((row) => [row.label, text(row.current), row.previous === null ? "—" : text(row.previous)])}
          />
        </>
      )}
    </section>
  );
}
