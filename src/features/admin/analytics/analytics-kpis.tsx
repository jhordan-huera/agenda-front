import type { ReactNode } from "react";
import { plural } from "@/lib/format";
import type { AnalyticsSnapshot } from "@/types";
import { FIGURE_ROW, FigureCard, FigureChip, FigureRowSkeleton, ShareBar } from "../figure-card";
import { ChangeChip } from "../overview/change-chip";
import { Sparkline } from "../overview/sparkline";
import { daysOf, rateChange, trend, type RateMetric } from "./analytics-days";
import { formatCount } from "./analytics-format";
import { platformKpis } from "./analytics-view";
import { useAnalyticsChartColors } from "./charts/analytics-chart-colors";
import type { Direction, MetricKey } from "./compare-metrics";
import { useCountUp } from "./use-count-up";

const LINE = "h-8 sm:h-9";
const Total = ({ children }: { children: string }) => <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">{children}</span>;

/** «+6 pts»: una tasa frente al periodo anterior. Que baje es bueno en las inasistencias. */
function PointsChip({ points, lowerIsBetter }: { points: number; lowerIsBetter?: boolean }) {
  if (points === 0) return <FigureChip>igual</FigureChip>;
  const good = lowerIsBetter ? points < 0 : points > 0;
  return (
    <FigureChip tone={good ? "good" : "bad"}>
      {points > 0 ? "+" : "−"}
      {Math.abs(points)} pts
    </FigureChip>
  );
}

/**
 * Las cifras clave (specs 066 y 081): de toda la plataforma en el periodo elegido, en las cinco pestañas, con su cambio y su forma. Cuentan
 * hasta su valor al cargar y al cambiar de periodo (sin «reducir movimiento»). «Negocios sanos» lleva a «Comparar» por salud; con un mes, que
 * no tiene salud (spec 057), sale cuántos tuvieron citas. Los ingresos y las citas sin cerrar van en las tarjetas de abajo.
 */
export function AnalyticsKpis({ snapshot, onPick }: { snapshot: AnalyticsSnapshot; onPick: (metric: MetricKey, direction: Direction) => void }) {
  const { colors } = useAnalyticsChartColors();
  const kpis = platformKpis(snapshot);
  const days = daysOf(snapshot);
  const appointments = useCountUp(kpis.appointments);
  const withAppointments = snapshot.platform.businessesWithAppointments;
  const line = (values: number[]) => <Sparkline values={values} color={colors.series} fill={colors.soft} className={LINE} />;

  return (
    <section aria-label="Cifras del periodo" className={FIGURE_ROW}>
      <FigureCard
        label="Citas"
        value={
          <>
            <span aria-hidden>{formatCount(appointments)}</span>
            <span className="sr-only">{kpis.appointments}</span>
          </>
        }
        chip={<ChangeChip pair={{ current: kpis.appointments, previous: kpis.previousAppointments }} />}
        spoken={`Antes, ${formatCount(kpis.previousAppointments)}`}
      >
        {days && line(trend(days.current.appointments))}
      </FigureCard>
      <RateCard
        label="Reservas online"
        rate={kpis.onlineRate}
        spoken={kpis.booked === null ? undefined : `${formatCount(kpis.online)} de ${formatCount(kpis.booked)} citas`}
        change={days && rateChange(days, "online")}
        metric="online"
        line={line}
      />
      <RateCard
        label="Inasistencias"
        rate={snapshot.platform.rates?.noShowRate ?? null}
        spoken="De las citas atendidas o a las que no asistieron"
        change={days && rateChange(days, "noShow")}
        metric="noShow"
        line={line}
      />
      {kpis.showHealth ? (
        <FigureCard
          label="Negocios sanos"
          value={
            <>
              {kpis.healthy}
              <Total>{`de ${kpis.businesses}`}</Total>
            </>
          }
          chip={kpis.atRisk ? <FigureChip tone="warning">{kpis.atRisk} en riesgo</FigureChip> : <FigureChip tone="good">bien</FigureChip>}
          spoken="Ver en Comparar, de menos a más salud"
          onClick={() => onPick("salud", "asc")}
        >
          <ShareBar share={kpis.businesses ? kpis.healthy / kpis.businesses : 0} className="my-3" />
        </FigureCard>
      ) : (
        withAppointments !== undefined && (
          <FigureCard
            label="Con citas"
            value={
              <>
                {withAppointments}
                <Total>{`de ${plural(kpis.businesses, "negocio", "negocios")}`}</Total>
              </>
            }
          >
            <ShareBar share={kpis.businesses ? withAppointments / kpis.businesses : 0} className="my-3" />
          </FigureCard>
        )
      )}
    </section>
  );
}

interface RateCardProps {
  label: string;
  rate: number | null;
  spoken?: string;
  change: { trend: number[]; points: number | null } | null;
  metric: RateMetric;
  line: (values: number[]) => ReactNode;
}

function RateCard({ label, rate, spoken, change, metric, line }: RateCardProps) {
  const percent = useCountUp(rate === null ? 0 : Math.round(rate * 100));
  const points = change?.points ?? null;
  return (
    <FigureCard
      label={label}
      value={
        rate === null ? (
          "—"
        ) : (
          <>
            <span aria-hidden>{Math.round(percent)} %</span>
            <span className="sr-only">{Math.round(rate * 100)} %</span>
          </>
        )
      }
      chip={rate !== null && points !== null && <PointsChip points={points} lowerIsBetter={metric === "noShow"} />}
      spoken={spoken}
    >
      {change && line(change.trend)}
    </FigureCard>
  );
}

/** Mientras llega la foto: las cifras con su mismo alto, para que nada salte. */
export const AnalyticsKpisSkeleton = () => <FigureRowSkeleton />;
