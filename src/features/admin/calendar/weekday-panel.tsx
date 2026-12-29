import { WEEK_DAYS } from "@/lib/constants/business";
import { plural } from "@/lib/format";
import type { AdminCalendarDayTotals } from "@/types";
import { ColumnsChart } from "../columns-chart";
import { Panel } from "../overview/panel";
import { byWeekday } from "./calendar-figures";

/** Las citas del mes por día de la semana (spec 081), con el más lleno en el color del panel. */
export function WeekdayPanel({ days }: { days: AdminCalendarDayTotals[] }) {
  const totals = byWeekday(days);
  const max = Math.max(...totals);
  return (
    <Panel id="por-dia" title="Por día de la semana">
      <ColumnsChart
        className="mt-3 min-h-36"
        strong={String(max > 0 ? totals.indexOf(max) : -1)}
        columns={totals.map((value, index) => ({
          key: String(index),
          label: WEEK_DAYS[index].short.slice(0, 3),
          value,
          text: String(value),
          spoken: `${WEEK_DAYS[index].label}: ${plural(value, "cita", "citas")}`,
        }))}
      />
    </Panel>
  );
}
