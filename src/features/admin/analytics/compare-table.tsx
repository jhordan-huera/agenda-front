import { ArrowDown, ArrowUp, ArrowUpDown } from "@/components/icons";
import { useId, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { formatCurrency, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BusinessAnalytics } from "@/types";
import { PlanBadge } from "../business-badges";
import { formatCount, formatGrowth, formatRate, HEALTH_LABELS } from "./analytics-format";
import { growDelay } from "./analytics-motion";
import { FEW_DATA_HINT, FewDataTag, HealthBadge, TypicalRate } from "./analytics-parts";
import type { Totals } from "./analytics-view";
import { barScale, columnLabel, metricOf, type CompareContext, type Direction, type Metric, type MetricKey } from "./compare-metrics";

/**
 * Las cifras en las que más es peor: en ámbar, en lugar del color del panel. Las negativas del crecimiento, en rojo.
 * El 500 se lee en los dos modos; en el oscuro, un poco más suave (como el ranking de antes).
 */
const WORSE_BAR = "bg-amber-500 dark:bg-amber-500/90";
const NEGATIVE_BAR = "bg-rose-500 dark:bg-rose-500/90";
/** Con muchos negocios, la tabla baja dentro de su caja y los títulos se quedan arriba. */
const TALL_TABLE = 12;
/** La columna del negocio, fija al desplazarse de lado (en el celular). */
const STICKY = "sticky left-0 z-10 bg-card shadow-[inset_-1px_0_0_var(--border)]";

const percent = (fraction: number) => `${Math.min(Math.max(fraction, 0), 1) * 100}%`;
const delayed = (index: number, width: string): CSSProperties => ({ width, ["--delay" as string]: growDelay(index) });

interface Column {
  key: MetricKey;
  /** La columna de la cifra elegida en «Ordenar por» cuando no es fija: con su barra. */
  chosen?: boolean;
}

/** El título de una columna: un botón que ordena por ella; el segundo toque invierte el orden. */
function SortHead({ metric, active, direction, onSort, className }: { metric: Metric; active: boolean; direction: Direction; onSort: (key: MetricKey) => void; className?: string }) {
  const Icon = !active ? ArrowUpDown : direction === "desc" ? ArrowDown : ArrowUp;
  return (
    <th
      scope="col"
      aria-sort={active ? (direction === "desc" ? "descending" : "ascending") : undefined}
      className={cn("px-2 py-2.5 align-bottom text-xs font-medium text-muted-foreground", className)}
    >
      <button
        type="button"
        onClick={() => onSort(metric.key)}
        title={metric.hint}
        className={cn(
          "inline-flex items-center gap-1 rounded-sm text-left leading-tight outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
          active && "font-semibold text-foreground",
        )}
      >
        {columnLabel(metric)}
        <Icon className={cn("size-3.5 shrink-0", !active && "opacity-40")} aria-hidden />
        <span className="sr-only">{active ? `. Ordenado ${direction === "desc" ? "de mayor a menor" : "de menor a mayor"}; tocar para invertir` : ". Ordenar por esta cifra"}</span>
      </button>
    </th>
  );
}

/** El negocio: su nombre (enlace a la ficha), «Pocos datos», su tipo y su plan. */
function BusinessCell({ business }: { business: BusinessAnalytics }) {
  return (
    <div className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <Link to={`/admin/businesses/${business.id}`} onClick={(event) => event.stopPropagation()} className="line-clamp-2 max-w-full text-sm font-semibold [overflow-wrap:anywhere] hover:underline">
          {business.name}
        </Link>
        {business.fewData && <FewDataTag title={FEW_DATA_HINT} className="h-4 px-1.5 text-[0.6875rem]" />}
      </div>
      <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <span className="truncate">{business.category.name}</span>
        <PlanBadge plan={business.plan} />
      </div>
    </div>
  );
}

/** La cifra con su dato pequeño debajo, a la derecha. */
function Figure({ value, detail, muted }: { value: ReactNode; detail?: ReactNode; muted?: boolean }) {
  return (
    <div className="text-right leading-tight">
      <p className={cn("text-sm font-semibold tabular-nums", muted && "text-muted-foreground")}>{value}</p>
      {detail !== null && detail !== undefined && <p className="mt-0.5 text-[0.6875rem] whitespace-nowrap text-muted-foreground tabular-nums">{detail}</p>}
    </div>
  );
}

const growthTone = (growth: number | "new") => (growth === "new" ? "text-muted-foreground" : growth > 0 ? "text-ink" : growth < 0 ? "text-foreground" : "");

interface CompareTableProps {
  /** Ya ordenados por la cifra. */
  rows: BusinessAnalytics[];
  metric: Metric;
  direction: Direction;
  ctx: CompareContext;
  /** Las columnas fijas (sin «Salud» con un mes). */
  columns: MetricKey[];
  /** Las sumas de lo que se ve, sólo con filtros o búsqueda. */
  totals: Totals | null;
  onSort: (key: MetricKey) => void;
  /** Al tocar un negocio (o Enter en su fila): su hoja. La fila, para devolverle el foco. */
  onOpen: (business: BusinessAnalytics, row: HTMLTableRowElement) => void;
}

/**
 * La tabla de «Comparar» (spec 066, historia 2): un negocio por fila con sus cifras principales y, si la cifra elegida
 * no es una de ellas, su columna con barra junto al nombre. Las citas llevan la barra del periodo y una fina del
 * anterior. Los títulos ordenan; la fila se abre con un toque o con Enter y el nombre lleva a la ficha. Con filtros,
 * una fila de totales al final. A lo ancho de un computador cabe entera; en el celular, cada negocio es una tarjeta
 * (`table-cards`) y se ordena con «Ordenar por».
 */
export function CompareTable({ rows, metric, direction, ctx, columns, totals, onSort, onOpen }: CompareTableProps) {
  const hintId = useId();
  const extra = !columns.includes(metric.key);
  const list: Column[] = [...(extra ? [{ key: metric.key, chosen: true }] : []), ...columns.map((key) => ({ key }))];
  const citasMax = Math.max(1, ...rows.flatMap((business) => [business.appointments, business.previousAppointments]));
  const scale = barScale(metric, rows, ctx);

  const openWithKeyboard = (event: KeyboardEvent<HTMLTableRowElement>, business: BusinessAnalytics) => {
    // Sólo la fila: Enter en el enlace del nombre sigue abriendo la ficha.
    if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onOpen(business, event.currentTarget);
  };

  /** La celda de una cifra en la fila de un negocio. */
  const cell = (column: Column, business: BusinessAnalytics, index: number): ReactNode => {
    const chosen = metricOf(column.key);
    if (column.chosen) {
      const value = chosen.value(business, ctx);
      const muted = Boolean(chosen.rateKey && business.fewData);
      const bar = value === null ? null : scale.bar(value);
      const color = muted
        ? "bg-muted-foreground/40"
        : (chosen.tone?.(business) ?? (chosen.scale === "signed" && value !== null && value < 0 ? NEGATIVE_BAR : chosen.worse ? WORSE_BAR : "bg-primary"));
      return (
        <div className="flex items-center gap-3">
          <div aria-hidden className="relative h-2 min-w-16 flex-1 rounded-full bg-foreground/[0.07]">
            {bar && <span className={cn("analytics-grow-x absolute inset-y-0 rounded-full", color, bar.size > 0 && "min-w-[3px]")} style={{ left: percent(bar.start), ...delayed(index, percent(bar.size)) }} />}
          </div>
          <Figure value={chosen.format(business, ctx)} detail={chosen.detail?.(business, ctx)} muted={value === null || muted} />
        </div>
      );
    }
    switch (column.key) {
      case "citas":
        return (
          <div className="flex items-center gap-3">
            <div aria-hidden className="flex min-w-16 flex-1 flex-col gap-1">
              <span className="block h-2 rounded-full bg-foreground/[0.07]">
                <span className="analytics-grow-x block h-full min-w-[3px] rounded-full bg-primary" style={delayed(index, percent(business.appointments / citasMax))} />
              </span>
              <span className="block h-1 rounded-full">
                {business.previousAppointments > 0 && (
                  <span className="analytics-grow-x block h-full rounded-full bg-foreground/20" style={delayed(index + 2, percent(business.previousAppointments / citasMax))} />
                )}
              </span>
            </div>
            <Figure value={formatCount(business.appointments)} detail={<span className={growthTone(business.growth)}>{formatGrowth(business.growth)}</span>} />
          </div>
        );
      case "ingresos":
        return <Figure value={formatCurrency(business.estimatedRevenue, business.currency)} detail={`cobrado ${formatCurrency(business.collected, business.currency)}`} />;
      case "online":
      case "inasistencias": {
        const rateKey = column.key === "online" ? "onlineRate" : "noShowRate";
        return (
          <Figure
            value={formatRate(business[rateKey])}
            detail={<TypicalRate business={business} rateKey={rateKey} category={ctx.category(business)} />}
            muted={business.fewData || business[rateKey] === null}
          />
        );
      }
      case "sin-cerrar":
        return <Figure value={<span className={cn(business.unclosed > 0 && "text-ink")}>{formatCount(business.unclosed)}</span>} />;
      case "salud":
        return (
          <div className="flex justify-end">
            <HealthBadge score={business.health.score} group={business.health.group} />
          </div>
        );
      default:
        return <Figure value={chosen.format(business, ctx)} detail={chosen.detail?.(business, ctx)} />;
    }
  };

  /** La celda de una cifra en la fila de totales (sólo las que se pueden sumar). */
  const total = (column: Column, sums: Totals): ReactNode => {
    if (column.chosen) return null;
    switch (column.key) {
      case "citas":
        return <Figure value={formatCount(sums.appointments)} detail={sums.growth === null ? null : `${formatGrowth(sums.growth)} · antes ${formatCount(sums.previousAppointments)}`} />;
      case "ingresos":
        return sums.currencies.length <= 1 ? (
          <Figure value={formatCurrency(sums.estimatedRevenue, sums.currencies[0])} detail={`cobrado ${formatCurrency(sums.collected, sums.currencies[0])}`} />
        ) : (
          <Figure value="Varias monedas" detail="no se suman" muted />
        );
      case "sin-cerrar":
        return <Figure value={formatCount(sums.unclosed)} detail={plural(sums.unclosedBusinesses, "negocio", "negocios")} />;
      case "salud":
        return <Figure value={`${sums.healthy} ${sums.healthy === 1 ? HEALTH_LABELS.healthy.toLowerCase() : "sanos"}`} detail={sums.atRisk ? `${sums.atRisk} en riesgo` : null} />;
      default:
        return null;
    }
  };

  return (
    // `relative`: lo que va fuera de la vista (los textos para el lector de pantalla) queda dentro de la caja que se
    // desplaza y no ensancha la página en el celular.
    <div className={cn("table-cards relative overflow-x-auto", rows.length > TALL_TABLE && "max-h-[40rem] overflow-y-auto overscroll-contain")}>
      <span id={hintId} className="sr-only">
        Pulsa Enter para ver sus cifras
      </span>
      <table className="w-full min-w-[52rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">
          Negocios por {columnLabel(metric).toLowerCase()}, {direction === "desc" ? "de mayor a menor" : "de menor a mayor"}
        </caption>
        <thead className={cn(rows.length > TALL_TABLE && "sticky top-0 z-20")}>
          <tr className="bg-muted/60 [&>th]:border-b">
            <th scope="col" className="w-10 px-3 @max-[60rem]:hidden py-2.5 text-right align-bottom text-xs font-medium text-muted-foreground">
              #
            </th>
            <th scope="col" className={cn(STICKY, "z-30 min-w-[13rem] bg-muted px-3 py-2.5 text-left align-bottom text-xs font-medium text-muted-foreground")}>
              Negocio
            </th>
            {list.map((column) => (
              <SortHead
                key={column.key}
                metric={metricOf(column.key)}
                active={metric.key === column.key}
                direction={direction}
                onSort={onSort}
                className={cn(
                  column.key === "citas" || column.chosen ? "min-w-[8rem] text-left" : "text-right [&>button]:ml-auto [&>button]:justify-end",
                )}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((business, index) => (
            <tr
              key={business.id}
              tabIndex={0}
              aria-describedby={hintId}
              onClick={(event) => onOpen(business, event.currentTarget)}
              onKeyDown={(event) => openWithKeyboard(event, business)}
              className="group cursor-pointer outline-none [&>td]:border-b [&>td]:border-border/60 [&>th]:border-b [&>th]:border-border/60 last:[&>td]:border-b-0 last:[&>th]:border-b-0 hover:[&>*]:bg-muted/40 focus-visible:[&>*]:bg-accent"
            >
              <td data-card="hide" className="px-3 py-3 @max-[60rem]:hidden text-right text-xs font-semibold text-muted-foreground tabular-nums">{index + 1}</td>
              <th scope="row" className={cn(STICKY, "px-3 py-3 @min-[52rem]:max-w-60 @min-[52rem]:@max-[54rem]:max-w-48 text-left font-normal group-hover:bg-muted/40 group-focus-visible:bg-accent")}>
                <BusinessCell business={business} />
              </th>
              {list.map((column) => (
                <td key={column.key} data-label={columnLabel(metricOf(column.key))} className="px-2 py-3 @min-[52rem]:@max-[54rem]:px-1">
                  {cell(column, business, index)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {totals && (
          <tfoot>
            <tr className="bg-muted/40 [&>*]:border-t">
              <td data-card="hide" className="px-2 py-3 @max-[60rem]:hidden" />
              <th scope="row" className={cn(STICKY, "bg-muted px-3 py-3 text-left text-sm font-semibold")}>
                Total de {plural(totals.businesses, "negocio", "negocios")}
              </th>
              {list.map((column) => (
                <td key={column.key} data-label={columnLabel(metricOf(column.key))} className="px-2 py-3 @min-[52rem]:@max-[54rem]:px-1">
                  {total(column, totals)}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
