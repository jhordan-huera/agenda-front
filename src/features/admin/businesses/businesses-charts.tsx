import { useCategories } from "@/hooks/queries/use-categories";
import type { AdminBusinessSummary, ISODate } from "@/types";
import { useAnalyticsChartColors } from "../analytics/charts/analytics-chart-colors";
import { ColumnsChart } from "../columns-chart";
import { Panel } from "../overview/panel";
import { SplitBar } from "../split-bar";
import { byType, signupColumns } from "./businesses";

/** Las altas de seis meses y los negocios por tipo (spec 081). */
export function BusinessesCharts({ businesses, today }: { businesses: AdminBusinessSummary[]; today: ISODate }) {
  const { label } = useCategories();
  const { colors, steps } = useAnalyticsChartColors();
  const signups = signupColumns(businesses, today);
  const total = signups.reduce((sum, { value }) => sum + value, 0);
  const types = byType(businesses, label);
  const tones = steps(types.filter(({ key }) => key !== "otros").length);
  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[1.35fr_1fr]">
      <Panel id="altas" title="Altas por mes" aside={<span className="text-xs text-muted-foreground tabular-nums">{total} en 6 meses</span>}>
        <ColumnsChart columns={signups} className="mt-3 min-h-40" />
      </Panel>
      <Panel id="tipos" title="Por tipo de negocio">
        <SplitBar parts={types.map((type, index) => ({ key: type.key, label: type.label, value: type.count, text: String(type.count), color: tones[index] ?? colors.previous }))} className="mt-4" />
      </Panel>
    </div>
  );
}
