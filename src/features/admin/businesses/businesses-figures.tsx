import { formatUsdAmount } from "@/lib/constants/business";
import { plural, toZonedDate } from "@/lib/format";
import type { AdminBusinessSummary, ISODate } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { FIGURE_ROW, FigureCard, FigureChip, ShareBar } from "../figure-card";
import { usd } from "../overview/overview";
import { Sparkline } from "../overview/sparkline";
import { idle, INACTIVE_DAYS, nearLimit } from "../sales-lists";
import { monthlyIncome, totalByMonth } from "./businesses";

/** Los que conviene mirar: la cifra filtra la lista. */
export type Focus = "limit" | "idle";

interface BusinessesFiguresProps {
  businesses: AdminBusinessSummary[];
  today: ISODate;
  focus: Focus | null;
  onFocus: (focus: Focus | null) => void;
}

/** Las cifras de «Negocios» (spec 081): cuántos hay, lo que pagan y a quiénes conviene escribirles. */
export function BusinessesFigures({ businesses, today, focus, onFocus }: BusinessesFiguresProps) {
  const { colors } = useAdminChartColors();
  const active = businesses.filter(({ business }) => business.status === "active").length;
  const fresh = businesses.filter(({ business }) => toZonedDate(business.createdAt).startsWith(today.slice(0, 7))).length;
  const income = monthlyIncome(businesses);
  const near = nearLimit(businesses);
  const unused = idle(businesses, today);
  const offers = [...new Set(near.map(({ offer }) => offer?.name).filter(Boolean))];
  const share = (count: number) => (active > 0 ? count / active : 0);
  const toggle = (value: Focus) => () => onFocus(focus === value ? null : value);

  return (
    <section aria-label="Cifras de los negocios" className={FIGURE_ROW}>
      <FigureCard
        label="Activos"
        value={
          <>
            {active}
            <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">de {businesses.length}</span>
          </>
        }
        chip={<FigureChip>{fresh > 0 ? plural(fresh, "nuevo", "nuevos") : "sin nuevos"}</FigureChip>}
        spoken="Los nuevos son de este mes"
      >
        <Sparkline values={totalByMonth(businesses, today)} color={colors.series} fill={colors.soft} className="h-8 sm:h-9" />
      </FigureCard>
      {income && (
        <FigureCard
          label="Mensualidades"
          value={usd(income.total)}
          chip={<FigureChip>{income.paying === 1 ? "paga 1" : `pagan ${income.paying}`}</FigureChip>}
          spoken={`${formatUsdAmount(income.total)} al mes, de los negocios activos`}
        >
          <ShareBar share={share(income.paying)} className="my-3" />
        </FigureCard>
      )}
      <FigureCard
        label="Cerca del límite"
        value={near.length}
        chip={near.length > 0 ? <FigureChip tone="warning">{offers.length === 1 ? `ofrece ${offers[0]}` : "80 % o más"}</FigureChip> : <FigureChip tone="good">bien</FigureChip>}
        spoken={`Usan el 80 % o más de su plan. ${focus === "limit" ? "Ver todos" : "Ver sólo ésos en la lista"}`}
        pressed={focus === "limit"}
        onClick={toggle("limit")}
      >
        <ShareBar share={share(near.length)} warning className="my-3" />
      </FigureCard>
      <FigureCard
        label={`Sin uso en ${INACTIVE_DAYS} días`}
        value={unused.length}
        chip={unused.length > 0 ? <FigureChip tone="warning">{unused.length === 1 ? "escríbele" : "escríbeles"}</FigureChip> : <FigureChip tone="good">bien</FigureChip>}
        spoken={focus === "idle" ? "Ver todos" : "Ver sólo ésos en la lista"}
        pressed={focus === "idle"}
        onClick={toggle("idle")}
      >
        <ShareBar share={share(unused.length)} warning className="my-3" />
      </FigureCard>
    </section>
  );
}
