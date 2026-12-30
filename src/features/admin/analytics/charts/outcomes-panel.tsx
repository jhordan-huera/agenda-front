import { ArrowRight } from "@/components/icons";
import { plural } from "@/lib/format";
import type { AnalyticsSnapshot } from "@/types";
import { Panel, PANEL_LINK } from "../../overview/panel";
import { formatCount } from "../analytics-format";
import { platformKpis } from "../analytics-view";
import { useAnalyticsChartColors } from "./analytics-chart-colors";

/** «Cómo terminaron» (spec 081): todas las citas del periodo. Las que siguen sin cerrar llevan a «Comparar», para ver de quién son. */
export function OutcomesPanel({ snapshot, onUnclosed, className }: { snapshot: AnalyticsSnapshot; onUnclosed: () => void; className?: string }) {
  const { colors } = useAnalyticsChartColors();
  const { outcomes } = snapshot.platform;
  const { unclosed, unclosedBusinesses } = platformKpis(snapshot);
  const rows = outcomes && [
    { key: "completed", label: "Atendidas", value: outcomes.completed, color: colors.series },
    { key: "noShow", label: "No asistieron", value: outcomes.noShow, color: colors.failed },
    { key: "cancelled", label: "Canceladas", value: outcomes.cancelled, color: "var(--color-amber-500)" },
    { key: "unclosed", label: "Sin cerrar", value: outcomes.unclosed, color: colors.previous },
  ];
  const total = rows?.reduce((sum, { value }) => sum + value, 0) ?? 0;
  return (
    <Panel id="resultados" title="Cómo terminaron" className={className} aside={rows && <span className="text-xs text-muted-foreground tabular-nums">{plural(total, "cita", "citas")}</span>}>
      {!rows ? (
        <p className="my-auto py-8 text-center text-muted-foreground">Sale con la próxima preparación.</p>
      ) : (
        <ul className="mt-4 flex max-h-72 flex-1 flex-col justify-around gap-3.5">
          {rows.map(({ key, label, value, color }) => {
            const percent = total > 0 ? (value / total) * 100 : 0;
            return (
              <li key={key}>
                <p className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate">{label}</span>
                  <span className="shrink-0 tabular-nums">
                    <span className="font-bold">{formatCount(value)}</span>
                    <span className="ml-2 inline-block w-10 text-right text-xs text-muted-foreground">{Math.round(percent)} %</span>
                  </span>
                </p>
                <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted">
                  <span className="panel-grow-x block h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {unclosed > 0 && (
        <button type="button" onClick={onUnclosed} className={`${PANEL_LINK} mt-4 w-fit cursor-pointer`}>
          {formatCount(unclosed)} sin cerrar en {plural(unclosedBusinesses, "negocio", "negocios")} <ArrowRight className="size-3.5" aria-hidden />
        </button>
      )}
    </Panel>
  );
}
