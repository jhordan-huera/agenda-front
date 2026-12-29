import { ChevronRight } from "@/components/icons";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { formatUsdAmount } from "@/lib/constants/business";
import { plural } from "@/lib/format";
import type { GrowthPair, PlatformStats } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import type { GrowthMetric } from "../growth-labels";
import { ChangeChip } from "./change-chip";
import { businessesTrend, longMonth, trendOf, usd } from "./overview";
import { Sparkline } from "./sparkline";

const CARD =
  "group flex min-w-0 flex-col rounded-xl bg-card px-3.5 pt-3.5 sm:px-4 pb-3 text-left ring-1 ring-foreground/10 outline-none transition-shadow hover:ring-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50";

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

function MetricCard({ label, value, pair, chip, values, spoken, to, onClick }: MetricProps) {
  const { colors } = useAdminChartColors();
  const content = (
    <>
      <span className="flex items-center justify-between gap-1 text-xs text-muted-foreground sm:text-[0.8125rem]">
        {label}
        <ChevronRight aria-hidden className="size-4 shrink-0 max-sm:hidden transition-[color,translate] group-hover:translate-x-0.5 group-hover:text-foreground" />
      </span>
      <span className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="text-2xl leading-tight font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums sm:text-[1.75rem]">{value}</span>
        {chip ?? <ChangeChip pair={pair} />}
      </span>
      <Sparkline values={values} color={colors.series} fill={colors.soft} className="mt-2 h-8 sm:h-9" />
      <span className="sr-only">. {spoken}</span>
    </>
  );
  return to ? (
    <Link to={to} className={CARD}>
      {content}
    </Link>
  ) : (
    <button type="button" aria-haspopup="dialog" onClick={onClick} className={CARD}>
      {content}
    </button>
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
    <section aria-label="Cifras del mes" className="grid grid-cols-2 gap-3 @[46rem]:auto-cols-fr @[46rem]:grid-flow-col @[46rem]:grid-cols-none">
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
        chip={
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-muted-foreground tabular-nums">
            {businesses.newThisMonth > 0 ? plural(businesses.newThisMonth, "nuevo", "nuevos") : "sin nuevos"}
          </span>
        }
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
