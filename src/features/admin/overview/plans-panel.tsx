import { ArrowRight } from "@/components/icons";
import { Link } from "react-router";
import { PLANS } from "@/lib/constants/plans";
import type { PlatformStats } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { Panel, PANEL_LINK } from "./panel";

/** «Negocios por plan»: una sola barra partida, del plan menor al mayor en tonos del mismo color, y las cifras debajo (spec 080). */
export function PlansPanel({ stats, idle, className }: { stats: PlatformStats; idle: number; className?: string }) {
  const { colors } = useAdminChartColors();
  const tones = [colors.soft, colors.series, `color-mix(in oklab, ${colors.series} 55%, var(--foreground))`];
  const plans = PLANS.map((plan, index) => ({ ...plan, count: stats.businessesByPlan[plan.id], color: tones[index] }));
  const others = [
    { label: "Nuevos este mes", count: stats.businesses.newThisMonth },
    { label: "Suspendidos", count: stats.businesses.suspended },
    { label: "Sin uso en 14 días", count: idle },
  ];
  return (
    <Panel
      id="planes"
      title="Por plan"
      className={className}
      aside={
        <Link to="/admin/businesses" className={PANEL_LINK}>
          Negocios <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      }
    >
      <div className="mt-4 flex h-5 gap-0.5 overflow-hidden rounded-md bg-muted" aria-hidden>
        {plans.filter((plan) => plan.count > 0).map((plan) => (
          <span key={plan.id} className="panel-grow-x" style={{ flexGrow: plan.count, backgroundColor: plan.color }} />
        ))}
      </div>
      <dl className="mt-3 space-y-2">
        {plans.map((plan) => (
          <div key={plan.id} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2">
              <span className="size-2.5 rounded-sm" style={{ backgroundColor: plan.color }} aria-hidden /> {plan.name}
            </dt>
            <dd className="font-bold tabular-nums">{plan.count}</dd>
          </div>
        ))}
      </dl>
      <dl className="mt-3 space-y-2 border-t pt-3">
        {others.map(({ label, count }) => (
          <div key={label} className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-bold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
