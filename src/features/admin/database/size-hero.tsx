import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { CHART_ANIMATION_MS, useChartEntrance } from "@/lib/chart-motion";
import { capitalize, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DatabaseHistoryPoint, DatabaseStats } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { ChartTable, TooltipBox } from "../chart-parts";
import { HERO_CARD } from "../overview/hero";
import { formatBytes, formatShare, isSectionError } from "./database-format";

const MB = 1024 * 1024;
/** El texto del degradado: Recharts lo lleva en atributos SVG, que aceptan las variables. */
const TEXT = "var(--hero-foreground)";
const TICK = { fontSize: 11, fill: TEXT, fillOpacity: 0.85 };
const DOT = { r: 5, fill: TEXT, stroke: "var(--hero)", strokeWidth: 2.5 };

type Point = DatabaseHistoryPoint & { label: string; mb: number };

/** La tarjeta grande de «Base de datos» (spec 081): lo que ocupa hoy y cómo ha crecido, desde cero, en los últimos 90 días. */
export function SizeHero({ stats, className }: { stats: DatabaseStats; className?: string }) {
  const gradient = useId();
  const animate = useChartEntrance();
  const { colors } = useAdminChartColors();
  const { size } = stats;
  const history = isSectionError(stats.history) ? null : stats.history;
  const data: Point[] = (history ?? []).map((point) => ({ ...point, label: formatDate(point.day, "d MMM").replace(".", ""), mb: point.sizeBytes / MB }));
  const [first, last] = [data[0], data.at(-1)];

  function SizeTooltip({ active, payload }: TooltipContentProps) {
    const point = payload?.[0]?.payload as Point | undefined;
    if (!active || !point) return null;
    return <TooltipBox title={capitalize(formatDate(point.day, "EEEE d 'de' MMMM"))} lines={[{ label: "La base", value: formatBytes(point.sizeBytes), color: colors.series }]} />;
  }

  return (
    <section aria-labelledby="size-title" className={cn(HERO_CARD, className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="size-title" className="text-sm font-medium">
            Ocupado
          </h2>
          {isSectionError(size) ? (
            <p className="mt-1 text-lg font-semibold">{size.error}</p>
          ) : (
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-4xl leading-none font-extrabold tracking-[-0.05em] tabular-nums sm:text-5xl">{formatBytes(size.sizeBytes)}</span>
              <span className="rounded-full bg-hero-foreground/15 px-2.5 py-1 text-xs font-semibold whitespace-nowrap">
                {formatShare(size.sizeBytes / size.limitBytes)} de {formatBytes(size.limitBytes)}
              </span>
            </p>
          )}
        </div>
        {data.length > 1 && <span className="rounded-full bg-hero-foreground/15 px-3 py-1 text-xs font-semibold whitespace-nowrap tabular-nums">{data.length} días</span>}
      </div>
      {!history ? (
        <p className="my-auto py-10 text-center text-sm text-hero-foreground/85">No se pudo leer su historial.</p>
      ) : data.length < 2 ? (
        <p className="my-auto py-10 text-center text-sm text-hero-foreground/85">La gráfica empieza con la segunda foto: se guarda una cada mañana, después de las 06:00.</p>
      ) : (
        <>
          <div
            className="mt-4 h-44 sm:h-48"
            role="img"
            aria-label={`Lo que ocupa la base: ${formatBytes(first!.sizeBytes)} el ${formatDate(first!.day, "d 'de' MMMM")} y ${formatBytes(last!.sizeBytes)} el ${formatDate(last!.day, "d 'de' MMMM")}.`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: -8 }}>
                <defs>
                  <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={TEXT} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={TEXT} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={TEXT} strokeOpacity={0.18} />
                <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={40} />
                <YAxis tick={TICK} tickLine={false} axisLine={false} width={58} tickCount={4} tickFormatter={(value: number) => `${Math.round(value)}\u00a0MB`} />
                <Tooltip content={SizeTooltip} cursor={{ stroke: TEXT, strokeOpacity: 0.5 }} />
                <Area
                  type="linear"
                  dataKey="mb"
                  stroke={TEXT}
                  strokeWidth={2.5}
                  fill={`url(#${gradient})`}
                  activeDot={DOT}
                  isAnimationActive={animate}
                  animationDuration={CHART_ANIMATION_MS}
                  dot={({ key, cx, cy, index }) => (index === data.length - 1 && cy != null ? <circle key={key} cx={cx} cy={cy} {...DOT} className={animate ? "panel-dot" : undefined} /> : <g key={key} />)}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <ChartTable
            onHero
            head={["Día", "La base", "Los archivos"]}
            rows={data.toReversed().map((point) => [capitalize(formatDate(point.day, "EEE d MMM")), formatBytes(point.sizeBytes), point.filesBytes === null ? "—" : formatBytes(point.filesBytes)])}
          />
        </>
      )}
    </section>
  );
}
