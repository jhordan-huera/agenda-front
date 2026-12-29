import { useId, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { ArrowRight } from "@/components/icons";
import { capitalize } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DailyCounts, PlatformStats } from "@/types";
import { ChartTable, TooltipBox } from "../chart-parts";
import { useAdminChartColors } from "../admin-chart-colors";
import { periodLabel } from "../growth-labels";
import { ChangeChip } from "./change-chip";
import { accumulate, longMonth, type DayPoint } from "./overview";

type Metric = keyof DailyCounts;

const METRICS: { value: Metric; short: string; label: string }[] = [
  { value: "appointments", short: "Citas", label: "Citas agendadas" },
  { value: "onlineBookings", short: "Reservas", label: "Reservas online" },
  { value: "newClients", short: "Pacientes", label: "Pacientes nuevos" },
];

/** El texto del degradado: Recharts lo lleva en atributos SVG, que aceptan las variables. */
const TEXT = "var(--hero-foreground)";
const TICK = { fontSize: 11, fill: TEXT, fillOpacity: 0.85 };
const DOT = { r: 5, fill: TEXT, stroke: "var(--hero)", strokeWidth: 2.5 };

/**
 * La tarjeta grande del Resumen (spec 080): lo que va del mes, acumulado día a día, frente al mes pasado completo (punteado), sobre
 * el degradado de la paleta del panel. Se elige qué cifra mirar, y `onOpen` abre de qué negocios es.
 */
export function GrowthHero({ growth, onOpen, className }: { growth: PlatformStats["growth"]; onOpen: (metric: Metric) => void; className?: string }) {
  const gradient = useId();
  const { colors } = useAdminChartColors();
  const [metric, setMetric] = useState<Metric>("appointments");
  const month = longMonth(growth.from.slice(0, 7));
  const previousMonth = longMonth(growth.previousFrom.slice(0, 7));
  const data = accumulate(growth.daily, metric);
  const last = data.findLast((point) => point.current !== null);
  const wholePrevious = data.findLast((point) => point.previous !== null)?.previous ?? 0;
  const pair = growth[metric];
  const { label } = METRICS.find((option) => option.value === metric)!;

  function HeroTooltip({ active, payload }: TooltipContentProps) {
    const point = payload?.[0]?.payload as DayPoint | undefined;
    if (!active || !point) return null;
    return (
      <TooltipBox
        title={`Día ${point.day} · acumulado`}
        lines={[
          ...(point.current === null ? [] : [{ label: capitalize(month), value: point.current, color: colors.series }]),
          ...(point.previous === null ? [] : [{ label: capitalize(previousMonth), value: point.previous, color: colors.previous }]),
        ]}
      />
    );
  }

  return (
    <section
      aria-labelledby="growth-title"
      className={cn("flex min-w-0 flex-col rounded-2xl bg-linear-to-br from-hero to-[color-mix(in_oklab,var(--hero),black_24%)] p-4 text-hero-foreground sm:p-5", className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 id="growth-title" className="text-sm font-medium">
            {label} en {month}
          </h2>
          <p className="mt-1 flex items-center gap-3">
            <span className="text-5xl leading-none font-extrabold tracking-[-0.06em] tabular-nums sm:text-6xl">{pair.current}</span>
            <ChangeChip pair={pair} onHero />
          </p>
          <p className="mt-2 text-xs text-hero-foreground/85">
            {pair.previous} {periodLabel(growth.previousFrom, growth.previousTo).replace(/^el /, "del ").replace(/^todo /, "en todo ")}
          </p>
        </div>
        <div role="radiogroup" aria-label="Qué cifra mirar" className="flex rounded-full bg-hero-foreground/12 p-1">
          {METRICS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={metric === option.value}
              aria-label={option.label}
              onClick={() => setMetric(option.value)}
              className={cn(
                "rounded-full px-2 py-1 text-xs @xs:px-3 font-medium outline-none hover:bg-hero-foreground/15 focus-visible:ring-3 focus-visible:ring-hero-foreground/60",
                metric === option.value && "bg-hero-foreground font-semibold text-hero hover:bg-hero-foreground",
              )}
            >
              {option.short}
            </button>
          ))}
        </div>
      </div>

      <div
        className="mt-3 h-44 sm:h-52"
        role="img"
        aria-label={`${label} acumuladas día a día: ${last?.current ?? 0} en ${month} hasta hoy y ${wholePrevious} en todo ${previousMonth}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: -8 }}>
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={TEXT} stopOpacity={0.35} />
                <stop offset="100%" stopColor={TEXT} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={TEXT} strokeOpacity={0.18} />
            <XAxis dataKey="day" tick={TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
            <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} width={40} tickCount={5} />
            <Tooltip content={HeroTooltip} cursor={{ stroke: TEXT, strokeOpacity: 0.5 }} />
            <Line type="monotone" dataKey="previous" stroke={TEXT} strokeOpacity={0.7} strokeWidth={2} strokeDasharray="4 4" dot={false} activeDot={{ ...DOT, r: 4 }} isAnimationActive={false} />
            <Area
              type="monotone"
              dataKey="current"
              stroke={TEXT}
              strokeWidth={2.5}
              fill={`url(#${gradient})`}
              activeDot={DOT}
              isAnimationActive={false}
              // Sólo el punto de hoy.
              dot={({ key, cx, cy, payload }) =>
                (payload as DayPoint).day === last?.day && cy != null ? <circle key={key} cx={cx} cy={cy} {...DOT} /> : <g key={key} />
              }
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
        <ul className="flex gap-4 text-hero-foreground/90">
          <li className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-[3px] border-hero-foreground" aria-hidden /> {capitalize(month)}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-[3px] border-dashed border-hero-foreground/70" aria-hidden /> {capitalize(previousMonth)}
          </li>
        </ul>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => onOpen(metric)}
          className="inline-flex items-center gap-1 rounded-md font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-hero-foreground/60"
        >
          Ver por negocio <ArrowRight className="size-3.5" aria-hidden />
        </button>
      </div>
      <ChartTable
        onHero
        head={["Día", `${capitalize(month)} (acumulado)`, `${capitalize(previousMonth)} (acumulado)`]}
        rows={data.map((point) => [point.day, point.current ?? "—", point.previous ?? "—"])}
      />
    </section>
  );
}
