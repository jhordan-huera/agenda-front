import { ArrowDown, ArrowUp } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AnalyticsSnapshot } from "@/types";
import { FIGURE_CELL, FIGURE_GRID, FigureCell } from "../figure-strip";
import { formatCount, formatGrowth } from "./analytics-format";
import { platformKpis } from "./analytics-view";
import type { Direction, MetricKey } from "./compare-metrics";
import { useCountUp } from "./use-count-up";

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
    <section aria-label="Cifras del periodo" className={cn(FIGURE_GRID, kpis.showHealth ? "lg:grid-cols-5" : "lg:grid-cols-4")}>
      <FigureCell
        label="Citas"
        value={formatCount(appointments)}
        spoken={`${plural(kpis.appointments, "cita", "citas")}${growthWords}`}
        detail={<GrowthText growth={kpis.growth} before={kpis.previousAppointments} />}
      />
      <FigureCell
        label="Ingresos estimados"
        value={oneCurrency ? formatCurrency(Math.round(revenue), currency) : <span className="text-lg">Varias monedas</span>}
        spoken={
          oneCurrency
            ? `Ingresos estimados: ${formatCurrency(kpis.estimatedRevenue, currency)}, cobrado ${formatCurrency(kpis.collected, currency)}`
            : `Ingresos en varias monedas: ${kpis.currencies.join(", ")}; no se suman`
        }
        detail={oneCurrency ? `Cobrado ${formatCurrency(kpis.collected, currency)}` : `${kpis.currencies.join(", ")}: no se suman`}
      />
      <FigureCell
        label="Reservas online"
        value={onlinePercent === null ? "—" : `${Math.round(online)} %`}
        spoken={onlinePercent === null ? "Reservas online: sin dato" : `Reservas online: ${onlinePercent} %, ${kpis.online} de ${kpis.booked} citas`}
        detail={kpis.booked === null ? "Sale con la próxima foto" : `${formatCount(kpis.online)} de ${formatCount(kpis.booked)} citas`}
      />
      <FigureCell
        label="Sin cerrar"
        value={<span className={cn(kpis.unclosed > 0 && "text-ink")}>{formatCount(unclosed)}</span>}
        spoken={`${plural(kpis.unclosed, "cita sin cerrar", "citas sin cerrar")} en ${plural(kpis.unclosedBusinesses, "negocio", "negocios")}`}
        detail={kpis.unclosedBusinesses ? `en ${plural(kpis.unclosedBusinesses, "negocio", "negocios")}` : "en ningún negocio"}
        onClick={() => onPick("sin-cerrar", "desc")}
        action="Ver en Comparar, de más a menos"
        className={kpis.showHealth ? undefined : "col-span-2 lg:col-span-1"}
      />
      {kpis.showHealth && (
        <FigureCell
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
    <div className={cn(FIGURE_GRID, "lg:grid-cols-5")} role="status" aria-label="Cargando las cifras">
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} className={cn(FIGURE_CELL, index === 4 && "col-span-2 lg:col-span-1")}>
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-3.5 w-28" />
        </div>
      ))}
    </div>
  );
}
