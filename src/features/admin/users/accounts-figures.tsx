import { plural } from "@/lib/format";
import type { AdminUserSummary, ISODate } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { FIGURE_ROW, FigureCard, FigureChip, ShareBar } from "../figure-card";
import { Sparkline } from "../overview/sparkline";
import { accountFigures } from "./accounts";

interface AccountsFiguresProps {
  rows: AdminUserSummary[];
  today: ISODate;
  /** Se registraron y no crearon su negocio. */
  withoutBusiness: number;
  /** La lista muestra sólo ésas. */
  onlyWithout: boolean;
  onWithout: () => void;
}

/** Las cifras de «Usuarios» (spec 081). «Sin negocio» filtra la lista. */
export function AccountsFigures({ rows, today, withoutBusiness, onlyWithout, onWithout }: AccountsFiguresProps) {
  const { colors } = useAdminChartColors();
  const { total, fresh, byMonth, week } = accountFigures(rows, today);
  return (
    <section aria-label="Cifras de las cuentas" className={FIGURE_ROW}>
      <FigureCard label="Cuentas" value={total} chip={<FigureChip>{fresh > 0 ? plural(fresh, "nueva", "nuevas") : "sin nuevas"}</FigureChip>} spoken="Las nuevas son de este mes">
        <Sparkline values={byMonth} color={colors.series} fill={colors.soft} className="h-8 sm:h-9" />
      </FigureCard>
      {week && (
        <FigureCard
          label="Entraron esta semana"
          value={
            <>
              {week.entered}
              <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">de {week.of}</span>
            </>
          }
          chip={week.of > 0 && <FigureChip>{Math.round((week.entered / week.of) * 100)} %</FigureChip>}
          spoken="En los últimos siete días, de las cuentas activas de los negocios"
        >
          <ShareBar share={week.of ? week.entered / week.of : 0} className="my-3" />
        </FigureCard>
      )}
      <FigureCard
        label="Sin negocio"
        value={withoutBusiness}
        chip={withoutBusiness > 0 ? <FigureChip tone="warning">{withoutBusiness === 1 ? "escríbele" : "escríbeles"}</FigureChip> : <FigureChip tone="good">bien</FigureChip>}
        spoken={`Se registraron y no crearon su negocio. ${onlyWithout ? "Ver todas" : "Ver sólo ésas en la lista"}`}
        pressed={onlyWithout}
        onClick={onWithout}
      >
        <ShareBar share={total ? withoutBusiness / total : 0} warning className="my-3" />
      </FigureCard>
    </section>
  );
}
