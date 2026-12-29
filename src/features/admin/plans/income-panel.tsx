import { formatUsdAmount } from "@/lib/constants/business";
import { getPlan } from "@/lib/constants/plans";
import { useAnalyticsChartColors } from "../analytics/charts/analytics-chart-colors";
import { Panel } from "../overview/panel";
import { SplitBar } from "../split-bar";
import type { PlanFigures } from "./plans";

/** Lo que dejan al mes las mensualidades de los negocios activos, por plan (spec 081). */
export function IncomePanel({ figures }: { figures: PlanFigures[] }) {
  const { steps } = useAnalyticsChartColors();
  const paid = figures.filter(({ id }) => id !== "free");
  const tones = steps(paid.length + 1);
  const total = Math.round(paid.reduce((sum, { income }) => sum + (income ?? 0) * 100, 0)) / 100;
  return (
    <Panel id="ingresos" title="Ingreso mensual por plan">
      {total === 0 ? (
        <p className="my-auto py-8 text-center text-muted-foreground">Todavía ningún negocio paga su mensualidad.</p>
      ) : (
        // Un tono de por medio: dos seguidos se parecen mucho.
        <SplitBar className="mt-4" parts={paid.map(({ id, income }, index) => ({ key: id, label: getPlan(id).name, value: income ?? 0, text: formatUsdAmount(income ?? 0), color: tones[index * 2] ?? tones[index] }))} />
      )}
      <p className="mt-auto flex items-baseline justify-between gap-3 pt-4">
        <span className="text-muted-foreground">Total al mes</span>
        <span className="text-2xl font-extrabold tracking-[-0.03em] tabular-nums">{formatUsdAmount(total)}</span>
      </p>
    </Panel>
  );
}
