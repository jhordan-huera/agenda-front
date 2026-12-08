import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { BusinessAnalytics, HealthGroup } from "@/types";
import { useAnalyticsChartColors } from "./analytics-chart-colors";
import { DonutChart } from "./donut-chart";

const GROUPS: { group: HealthGroup; label: string }[] = [
  { group: "healthy", label: "Sanos" },
  { group: "risk", label: "En riesgo" },
  { group: "critical", label: "Críticos" },
];

/**
 * «Salud y ventas» (spec 057, RF-019): cuántos negocios activos están sanos, en riesgo y críticos, con los colores que
 * ya significan eso (las únicas partes fuera de la gama del panel). Las partes en cero no salen.
 */
export function HealthGroupsChart({ businesses }: { businesses: BusinessAnalytics[] }) {
  const { health } = useAnalyticsChartColors();
  const colors: Record<HealthGroup, string> = { healthy: health.healthy, risk: health.risk, critical: health.critical };
  const slices = GROUPS.map(({ group, label }) => ({
    key: group,
    label,
    value: businesses.filter((business) => business.health.group === group).length,
    color: colors[group],
  })).filter((slice) => slice.value > 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cómo están los negocios</CardTitle>
        <CardDescription>Los negocios activos por su salud: sanos de 70 a 100 puntos, en riesgo de 40 a 69 y críticos con menos de 40.</CardDescription>
      </CardHeader>
      <CardContent>
        <DonutChart label="Salud de los negocios activos" slices={slices} unit="negocios" head="Salud" empty="Aún no hay negocios activos" />
      </CardContent>
    </Card>
  );
}
