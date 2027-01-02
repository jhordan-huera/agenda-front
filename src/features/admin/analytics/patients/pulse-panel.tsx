import { useId, useMemo, useState, type PointerEvent } from "react";
import { formatCurrency, formatShortDate, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PatientsAnalytics } from "@/types";
import { CountUp } from "../../count-up";
import { formatCount, formatRate } from "../analytics-format";
import { useAnalyticsChartColors } from "../charts/analytics-chart-colors";
import { share, type PatientsSummary } from "./patients-view";
import { pulseLine, pulseShares, pulseTotal, type PulseMetric } from "./pulse-view";

const METRICS: { value: PulseMetric; label: string }[] = [
  { value: "revenue", label: "Ganado" },
  { value: "registered", label: "Pacientes registrados" },
  { value: "completed", label: "Citas atendidas" },
  { value: "online", label: "Reservas online" },
];
/** El dibujo: se estira al ancho de la caja, así que aquí no hay textos. */
const WIDTH = 1000;
const HEIGHT = 300;

interface PulsePanelProps {
  data: PatientsAnalytics;
  /** El negocio elegido (null: todos) y la suma de lo que se ve. */
  selected: string | null;
  onSelect: (id: string | null) => void;
  summary: PatientsSummary;
}

/**
 * El «Pulso» (spec 085): una sola gráfica grande. Arriba, cuatro cifras; la que se toca es la que se dibuja, acumulada día por día. Al pasar
 * por encima, con el dedo o con las flechas, se lee cuánto se llevaba ese día. Debajo, cuánto pone cada negocio: al tocarlo, todo queda con lo
 * suyo.
 */
export function PulsePanel({ data, selected, onSelect, summary }: PulsePanelProps) {
  const gradient = useId();
  const { colors, steps } = useAnalyticsChartColors();
  const [metric, setMetric] = useState<PulseMetric>("revenue");
  /** El día que se está leyendo; null: el último. */
  const [at, setAt] = useState<number | null>(null);
  const { businesses, period, from, to } = data;
  const { currency } = summary;
  const shown = useMemo(() => (selected ? businesses.filter((business) => business.id === selected) : businesses), [businesses, selected]);
  const points = useMemo(() => pulseLine(shown, metric, { from, to }, period, currency), [shown, metric, from, to, period, currency]);
  const shares = pulseShares(businesses, metric, period, currency);
  const tones = steps(Math.max(shares.length, 1));
  const text = (value: number, key: PulseMetric = metric) => (key === "revenue" ? formatCurrency(value, currency) : formatCount(value));

  const last = points.length - 1;
  const index = Math.min(at ?? last, last);
  const point = points[index];
  const max = Math.max(1, ...points.map((item) => item.value));
  const x = (position: number) => (last > 0 ? (position / last) * WIDTH : WIDTH);
  const y = (value: number) => HEIGHT - (value / max) * (HEIGHT - 16);
  const line = points.length === 1 ? `M0 ${y(points[0].value)}L${WIDTH} ${y(points[0].value)}` : points.map((item, position) => `${position ? "L" : "M"}${x(position).toFixed(1)} ${y(item.value).toFixed(1)}`).join("");
  const label = METRICS.find((item) => item.value === metric)!.label;

  const read = (event: PointerEvent<HTMLInputElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setAt(Math.round(Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1) * last));
  };

  return (
    <section aria-label="Pulso">
      <div role="radiogroup" aria-label="Qué cifra dibujar" className="grid grid-cols-2 gap-x-3 gap-y-4 border-b @[46rem]:grid-cols-4">
        {METRICS.map((item) => {
          const active = item.value === metric;
          return (
            <button
              key={item.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setMetric(item.value);
                setAt(null);
              }}
              className={cn(
                "group -mb-px flex flex-col justify-between border-b-[3px] border-transparent pr-2 pb-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/60",
                active && "border-primary",
              )}
            >
              <span className={cn("text-xs sm:text-sm", active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")}>{item.label}</span>
              <span
                className={cn(
                  "mt-1 text-2xl leading-tight font-semibold tracking-[-0.05em] tabular-nums sm:text-3xl @[60rem]:text-4xl",
                  active ? "text-ink" : "text-foreground/75 group-hover:text-foreground",
                )}
              >
                <CountUp>{text(pulseTotal(shown, item.value, period, currency), item.value)}</CountUp>
              </span>
            </button>
          );
        })}
      </div>

      {!point ? (
        <p className="py-20 text-center text-sm text-muted-foreground">Este mes recién empieza: la gráfica sale mañana.</p>
      ) : (
        <>
          <p className="mt-5 flex min-h-8 flex-wrap items-baseline justify-between gap-x-4">
            <span className="text-xs text-muted-foreground sm:text-sm">
              {label}, hasta el {formatShortDate(point.day)}
              {point.added > 0 && at !== null && ` (+${text(point.added)} ese día)`}
            </span>
            <span className="ml-auto text-xl font-bold tracking-[-0.03em] tabular-nums">{text(point.value)}</span>
          </p>
          <div className="relative mt-1 rounded-md focus-within:ring-3 focus-within:ring-ring/60">
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden className="panel-draw block h-60 w-full @[46rem]:h-80">
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={colors.series} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={colors.series} stopOpacity={0} />
                </linearGradient>
              </defs>
              <path d={`${line}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`} fill={`url(#${gradient})`} />
              <path d={line} fill="none" stroke={colors.series} strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              {at !== null && <line x1={x(index)} x2={x(index)} y1={0} y2={HEIGHT} stroke="currentColor" strokeOpacity={0.5} vectorEffect="non-scaling-stroke" />}
            </svg>
            {at !== null && (
              <span
                aria-hidden
                className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground"
                style={{ left: `${(x(index) / WIDTH) * 100}%`, top: `${(y(point.value) / HEIGHT) * 100}%` }}
              />
            )}
            <input
              type="range"
              min={0}
              max={last}
              value={index}
              disabled={last === 0}
              onChange={(event) => setAt(Number(event.target.value))}
              onPointerMove={read}
              onPointerDown={read}
              onPointerLeave={() => setAt(null)}
              aria-label={`${label}, día por día`}
              aria-valuetext={`${formatShortDate(point.day)}: ${text(point.value)}`}
              className="absolute inset-0 m-0 size-full cursor-crosshair touch-pan-y opacity-0"
            />
          </div>
          <p aria-hidden className="mt-2 flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{formatShortDate(points[0].day)}</span>
            {last > 1 && <span className="max-[340px]:hidden">{formatShortDate(points[Math.floor(last / 2)].day)}</span>}
            {last > 0 && <span>{formatShortDate(points[last].day)}</span>}
          </p>
        </>
      )}

      {shares.length > 0 && businesses.length > 1 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold">Cuánto pone cada negocio</h2>
          <div aria-hidden className="mt-3 flex h-12 gap-[3px] overflow-hidden rounded-lg">
            {shares.map((item, position) => (
              <span
                key={item.id ?? "otros"}
                className={cn("panel-grow-x min-w-1", selected && item.id !== selected && "opacity-30")}
                style={{ flex: `${item.value} 1 0`, backgroundColor: item.id === null ? colors.previous : tones[position] }}
              />
            ))}
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {shares.map((item, position) => {
              const content = (
                <>
                  <span aria-hidden className="size-3 shrink-0 rounded-[3px]" style={{ backgroundColor: item.id === null ? colors.previous : tones[position] }} />
                  <span className="min-w-0 break-words">
                    {item.name}{" "}
                    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
                      {text(item.value)} · {formatRate(item.share)}
                    </span>
                  </span>
                </>
              );
              const box = "flex min-h-9 max-w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm";
              return (
                <li key={item.id ?? "otros"} className="max-w-full">
                  {item.id === null ? (
                    <span className={box}>{content}</span>
                  ) : (
                    <button
                      type="button"
                      aria-pressed={item.id === selected}
                      onClick={() => onSelect(item.id === selected ? null : item.id)}
                      className={cn(box, "ring-1 ring-border outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/60", item.id === selected && "bg-accent ring-primary")}
                    >
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <Facts summary={summary} sinceStart={period === "all"} />
    </section>
  );
}

/** Lo demás del periodo, en una línea de cifras sin cajas. */
function Facts({ summary, sinceStart }: { summary: PatientsSummary; sinceStart: boolean }) {
  const closed = summary.completed + summary.noShow;
  const facts: { label: string; value: string; detail: string }[] = [
    { label: "Ganado por cita", value: summary.average === null ? "—" : formatCurrency(summary.average, summary.currency), detail: "en promedio" },
    {
      label: "Atendidos",
      value: formatCount(summary.attended),
      detail: sinceStart ? `${formatRate(share(summary.attended, summary.totalRegistered))} de los registrados` : plural(summary.registered, "paciente nuevo", "pacientes nuevos"),
    },
    { label: "Han vuelto", value: formatCount(summary.returned), detail: `${formatRate(share(summary.returned, summary.attended))} de los atendidos` },
    { label: "Con próxima cita", value: formatCount(summary.upcoming), detail: "pacientes, hoy" },
    { label: "No asistieron", value: formatCount(summary.noShow), detail: `${formatRate(share(summary.noShow, closed))} de las cerradas` },
    { label: "Canceladas", value: formatCount(summary.cancelled), detail: `de ${plural(summary.booked + summary.cancelled, "cita", "citas")}` },
  ];
  return (
    <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 border-t pt-6 @[34rem]:grid-cols-3 @[60rem]:grid-cols-6">
      {facts.map((fact) => (
        <div key={fact.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground sm:text-sm">{fact.label}</dt>
          <dd className="mt-1 text-2xl leading-tight font-semibold tracking-[-0.04em] tabular-nums">
            <CountUp>{fact.value}</CountUp>
          </dd>
          <dd className="mt-0.5 text-xs text-muted-foreground">{fact.detail}</dd>
        </div>
      ))}
    </dl>
  );
}
