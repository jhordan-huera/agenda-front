import { capitalize, formatDate, plural } from "@/lib/format";
import type { AdminCalendarDayTotals, ISODate } from "@/types";
import { FIGURE_ROW, FigureCard, FigureChip } from "../figure-card";
import { ChangeChip } from "../overview/change-chip";
import { periodSummary, totalsOf } from "./calendar-figures";

interface CalendarFiguresProps {
  /** Sólo los días del periodo que se ve. */
  days: AdminCalendarDayTotals[];
  /** Las citas del periodo anterior; undefined mientras llegan. */
  previous: number | undefined;
  period: "month" | "week";
  today: ISODate;
  /** Las de hoy, si el periodo lo incluye. */
  todayTotals: AdminCalendarDayTotals | null;
  onSelect: (date: ISODate) => void;
}

/** Las cifras del calendario (spec 081): cuántas citas, cuántas al día, el día más lleno y las que faltan por cerrar. */
export function CalendarFigures({ days, previous, period, today, todayTotals, onSelect }: CalendarFiguresProps) {
  const totals = totalsOf(days, () => true);
  const { busiest, average } = periodSummary(days);
  const of = period === "month" ? "el mes" : "la semana";
  return (
    <section aria-label={`Cifras de ${of}`} className={FIGURE_ROW}>
      <FigureCard
        label={period === "month" ? "Citas en el mes" : "Citas en la semana"}
        value={totals.appointments}
        chip={previous !== undefined && <ChangeChip pair={{ current: totals.appointments, previous }} />}
        spoken={previous === undefined ? undefined : `${of === "el mes" ? "El mes anterior" : "La semana anterior"}, ${previous}`}
      />
      <FigureCard
        label="Promedio por día"
        value={Math.round(average)}
        chip={totals.unclosed > 0 && <FigureChip tone="warning">{totals.unclosed} sin cerrar</FigureChip>}
        spoken="De los días con citas"
      />
      <FigureCard
        label="Día más lleno"
        value={busiest ? formatDate(busiest.date, "EEE d").replace(".", "") : "—"}
        chip={busiest && <FigureChip>{plural(busiest.appointments, "cita", "citas")}</FigureChip>}
        spoken={busiest ? `${capitalize(formatDate(busiest.date, "EEEE d 'de' MMMM"))}. Ver ese día` : undefined}
        onClick={busiest ? () => onSelect(busiest.date) : undefined}
      />
      <FigureCard
        label="Hoy"
        value={todayTotals ? todayTotals.appointments : "—"}
        chip={todayTotals && <FigureChip>{plural(todayTotals.businesses, "negocio", "negocios")}</FigureChip>}
        spoken={todayTotals ? "Ver hoy" : "No está en este periodo"}
        onClick={todayTotals && todayTotals.appointments > 0 ? () => onSelect(today) : undefined}
      />
    </section>
  );
}
