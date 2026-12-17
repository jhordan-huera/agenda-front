import { ArrowDown, ArrowRight, ArrowUp } from "@/components/icons";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AnalyticsSnapshot } from "@/types";
import { formatCount, formatGrowth } from "./analytics-format";
import { platformKpis } from "./analytics-view";
import type { Direction, MetricKey } from "./compare-metrics";
import { useCountUp } from "./use-count-up";

/** La rejilla de la franja: dos columnas en el celular y una por cifra desde `lg`; las líneas son el fondo entre celdas. */
const GRID = "grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-foreground/10 ring-1 ring-foreground/10";
const CELL = "flex min-w-0 flex-col gap-1 bg-card px-4 py-3.5 text-left";

interface CellProps {
  label: string;
  /** La cifra que cuenta (sólo a la vista); `spoken` es la que oye el lector de pantalla. */
  value: ReactNode;
  spoken: string;
  detail: ReactNode;
  /** «Sin cerrar» y «Salud» llevan a «Comparar» con ese orden. */
  onClick?: () => void;
  action?: string;
  className?: string;
}

function KpiCell({ label, value, spoken, detail, onClick, action, className }: CellProps) {
  const content = (
    <>
      <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        {label}
        {onClick && <ArrowRight className="size-3.5 text-ink opacity-70 transition-opacity group-hover:opacity-100" aria-hidden />}
      </span>
      <span aria-hidden className="text-2xl leading-tight font-bold tracking-tight tabular-nums">
        {value}
      </span>
      <span className="min-w-0 truncate text-xs text-muted-foreground tabular-nums">{detail}</span>
      <span className="sr-only">
        {spoken}
        {action && `. ${action}`}
      </span>
    </>
  );
  if (!onClick) return <div className={cn(CELL, className)}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(CELL, "group cursor-pointer transition-colors outline-none hover:bg-accent/40 focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50", className)}
    >
      {content}
    </button>
  );
}

/** El cambio de las citas frente al periodo anterior: con su flecha y en el color del panel si sube. */
function GrowthText({ growth, before }: { growth: number | "new" | null; before: number }) {
  if (growth === null) return <>Sin citas antes ni ahora</>;
  if (growth === "new") return <>Nuevo · antes {formatCount(before)}</>;
  const Arrow = growth < 0 ? ArrowDown : ArrowUp;
  return (
    <>
      <span className={cn("inline-flex items-center gap-0.5 font-semibold", growth > 0 ? "text-ink" : "text-foreground")}>
        {growth !== 0 && <Arrow className="size-3" aria-hidden />}
        {formatGrowth(growth).replace(/^[+−]/, "")}
      </span>{" "}
      antes {formatCount(before)}
    </>
  );
}

/**
 * La franja de cifras clave (spec 066, historia 1): de toda la plataforma en el periodo elegido, en las cinco pestañas.
 * Las cifras cuentan hasta su valor al cargar y al cambiar de periodo (sin «reducir movimiento»). «Sin cerrar» y «Salud»
 * llevan a «Comparar» ordenada por esa cifra; con un mes, «Salud» no sale porque es de hoy (spec 057).
 */
export function AnalyticsKpis({ snapshot, onPick }: { snapshot: AnalyticsSnapshot; onPick: (metric: MetricKey, direction: Direction) => void }) {
  const kpis = platformKpis(snapshot);
  const oneCurrency = kpis.currencies.length <= 1;
  const currency = kpis.currencies[0];
  const onlinePercent = kpis.onlineRate === null ? null : Math.round(kpis.onlineRate * 100);

  const appointments = useCountUp(kpis.appointments);
  const revenue = useCountUp(oneCurrency ? kpis.estimatedRevenue : 0);
  const online = useCountUp(onlinePercent ?? 0);
  const unclosed = useCountUp(kpis.unclosed);
  const healthy = useCountUp(kpis.healthy);

  const growthWords =
    kpis.growth === null ? "" : kpis.growth === "new" ? ", nuevas" : `, ${formatGrowth(kpis.growth)} frente al periodo anterior (antes ${kpis.previousAppointments})`;

  return (
    <section aria-label="Cifras del periodo" className={cn(GRID, kpis.showHealth ? "lg:grid-cols-5" : "lg:grid-cols-4")}>
      <KpiCell
        label="Citas"
        value={formatCount(appointments)}
        spoken={`${plural(kpis.appointments, "cita", "citas")}${growthWords}`}
        detail={<GrowthText growth={kpis.growth} before={kpis.previousAppointments} />}
      />
      <KpiCell
        label="Ingresos estimados"
        value={oneCurrency ? formatCurrency(Math.round(revenue), currency) : <span className="text-lg">Varias monedas</span>}
        spoken={
          oneCurrency
            ? `Ingresos estimados: ${formatCurrency(kpis.estimatedRevenue, currency)}, cobrado ${formatCurrency(kpis.collected, currency)}`
            : `Ingresos en varias monedas: ${kpis.currencies.join(", ")}; no se suman`
        }
        detail={oneCurrency ? `Cobrado ${formatCurrency(kpis.collected, currency)}` : `${kpis.currencies.join(", ")}: no se suman`}
      />
      <KpiCell
        label="Reservas online"
        value={onlinePercent === null ? "—" : `${Math.round(online)} %`}
        spoken={onlinePercent === null ? "Reservas online: sin dato" : `Reservas online: ${onlinePercent} %, ${kpis.online} de ${kpis.booked} citas`}
        detail={kpis.booked === null ? "Sale con la próxima foto" : `${formatCount(kpis.online)} de ${formatCount(kpis.booked)} citas`}
      />
      <KpiCell
        label="Sin cerrar"
        value={<span className={cn(kpis.unclosed > 0 && "text-ink")}>{formatCount(unclosed)}</span>}
        spoken={`${plural(kpis.unclosed, "cita sin cerrar", "citas sin cerrar")} en ${plural(kpis.unclosedBusinesses, "negocio", "negocios")}`}
        detail={kpis.unclosedBusinesses ? `en ${plural(kpis.unclosedBusinesses, "negocio", "negocios")}` : "en ningún negocio"}
        onClick={() => onPick("sin-cerrar", "desc")}
        action="Ver en Comparar, de más a menos"
        className={kpis.showHealth ? undefined : "col-span-2 lg:col-span-1"}
      />
      {kpis.showHealth && (
        <KpiCell
          label="Salud"
          value={
            <>
              {formatCount(healthy)} <span className="text-sm font-medium tracking-normal text-muted-foreground">de {formatCount(kpis.businesses)} sanos</span>
            </>
          }
          spoken={`${kpis.healthy} de ${kpis.businesses} negocios sanos, ${kpis.atRisk} en riesgo o críticos`}
          detail={
            kpis.atRisk ? (
              <span className="font-semibold text-amber-700 dark:text-amber-300">{plural(kpis.atRisk, "en riesgo o crítico", "en riesgo o críticos")}</span>
            ) : (
              "Ninguno en riesgo"
            )
          }
          onClick={() => onPick("salud", "asc")}
          action="Ver en Comparar, de menos a más salud"
          className="col-span-2 lg:col-span-1"
        />
      )}
    </section>
  );
}

/** Mientras llega la foto: la franja del mismo alto, para que nada salte. */
export function AnalyticsKpisSkeleton() {
  return (
    <div className={cn(GRID, "lg:grid-cols-5")} role="status" aria-label="Cargando las cifras">
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} className={cn(CELL, index === 4 && "col-span-2 lg:col-span-1")}>
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-3.5 w-28" />
        </div>
      ))}
    </div>
  );
}
