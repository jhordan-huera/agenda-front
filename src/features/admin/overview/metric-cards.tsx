import type { ReactNode } from "react";
import { formatUsdAmount } from "@/lib/constants/business";
import { plural } from "@/lib/format";
import type { GrowthPair, PlatformStats } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { FIGURE_ROW, FigureCard, FigureChip } from "../figure-card";
import type { GrowthMetric } from "../growth-labels";
import { ChangeChip } from "./change-chip";
import { businessesTrend, longMonth, trendOf, usd } from "./overview";
import { Sparkline } from "./sparkline";

interface MetricProps {
  label: string;
  value: ReactNode;
  pair: GrowthPair;
  /** En lugar del porcentaje, si dice más (p. ej. «+1»). */
  chip?: ReactNode;
  values: number[];
  /** Lo que hace al tocarla y con qué se compara, para el lector de pantalla. */
  spoken: string;
  to?: string;
  onClick?: () => void;
}

function MetricCard({ pair, chip, values, ...card }: MetricProps) {
  const { colors } = useAdminChartColors();
  return (
    <FigureCard {...card} chip={chip ?? <ChangeChip pair={pair} />}>
      <Sparkline values={values} color={colors.series} fill={colors.soft} className="h-8 sm:h-9" />
    </FigureCard>
  );
}

/**
 * Las cifras del mes frente a los mismos días del pasado: lo cobrado lleva a Cobros; las demás abren de qué negocios son
 * (spec 042). Las citas agendadas van en la tarjeta grande.
 */
export function MetricCards({ stats, onOpen }: { stats: PlatformStats; onOpen: (metric: GrowthMetric) => void }) {
  const { growth, billing, businesses } = stats;
  const paid = billing?.paid;
  const before = `los mismos días de ${longMonth(growth.previousFrom.slice(0, 7))}`;
  return (
    <section aria-label="Cifras del mes" className={FIGURE_ROW}>
      {paid && (
        <MetricCard
          label="Cobrado"
          value={usd(paid.current)}
          pair={paid}
          values={paid.byMonth.map(({ amount }) => amount)}
          spoken={`${formatUsdAmount(paid.previous)} en ${before}. Abre Cobros.`}
          to="/admin/billing"
        />
      )}
      <MetricCard
        label="Negocios activos"
        value={
          <>
            {businesses.active}
            <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">de {businesses.total}</span>
          </>
        }
        pair={growth.newBusinesses}
        chip={<FigureChip>{businesses.newThisMonth > 0 ? plural(businesses.newThisMonth, "nuevo", "nuevos") : "sin nuevos"}</FigureChip>}
        values={businessesTrend(stats)}
        spoken="Ver los negocios nuevos."
        onClick={() => onOpen("newBusinesses")}
      />
      <MetricCard
        label="Reservas online"
        value={growth.onlineBookings.current}
        pair={growth.onlineBookings}
        values={trendOf(growth.daily, "onlineBookings")}
        spoken={`${growth.onlineBookings.previous} en ${before}. Ver de qué negocios son.`}
        onClick={() => onOpen("onlineBookings")}
      />
      <MetricCard
        label="Pacientes nuevos"
        value={growth.newClients.current}
        pair={growth.newClients}
        values={trendOf(growth.daily, "newClients")}
        spoken={`${growth.newClients.previous} en ${before}. Ver de qué negocios son.`}
        onClick={() => onOpen("newClients")}
      />
    </section>
  );
}
