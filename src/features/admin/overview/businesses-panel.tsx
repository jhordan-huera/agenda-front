import { Link } from "react-router";
import type { AdminBusinessSummary } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { ChangeChip } from "./change-chip";
import { busiest } from "./overview";
import { Panel } from "./panel";

/** «Citas por negocio»: lo que va del mes en la barra y los mismos días del mes pasado en la raya (spec 080). */
export function BusinessesPanel({ businesses, previousMonth, className }: { businesses: AdminBusinessSummary[]; previousMonth: string; className?: string }) {
  const { colors } = useAdminChartColors();
  const rows = busiest(businesses);
  const max = Math.max(1, ...rows.map(({ growth }) => Math.max(growth.current, growth.previous)));
  return (
    <Panel
      id="citas-por-negocio"
      title="Citas por negocio"
      className={className}
      aside={
        rows.length > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-3 w-0.5 bg-foreground/60" aria-hidden /> {previousMonth}
          </span>
        )
      }
    >
      {rows.length === 0 ? (
        <p className="my-auto py-8 text-center text-muted-foreground">Todavía no hay citas agendadas este mes.</p>
      ) : (
        <ul className="mt-1.5 divide-y">
          {rows.map(({ business, growth }) => (
            <li key={business.id} className="py-2.5 last:pb-0">
              <div className="flex items-center justify-between gap-2">
                <Link to={`/admin/businesses/${business.id}`} className="line-clamp-2 min-w-0 font-medium [overflow-wrap:anywhere] hover:underline">
                  {business.name}
                </Link>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="font-bold tabular-nums">{growth.current}</span>
                  <span className="sr-only">este mes y {growth.previous} en los mismos días del mes pasado</span>
                  <ChangeChip pair={growth} />
                </span>
              </div>
              <div className="relative mt-2 h-2 rounded-full bg-muted" aria-hidden>
                <div className="panel-grow-x h-full rounded-full" style={{ width: `${(growth.current / max) * 100}%`, backgroundColor: colors.series }} />
                {growth.previous > 0 && (
                  <div className="absolute -top-0.5 h-3 w-0.5 -translate-x-full bg-foreground/60 ring-1 ring-card" style={{ left: `${(growth.previous / max) * 100}%` }} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
