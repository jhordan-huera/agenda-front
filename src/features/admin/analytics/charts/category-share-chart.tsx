import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalyticsSnapshot } from "@/types";
import { pieSlices } from "../analytics-period";
import { useAnalyticsChartColors } from "./analytics-chart-colors";
import { DonutChart, type DonutSlice } from "./donut-chart";

/**
 * «Por tipo» (spec 057, RF-018): cómo se reparten las citas del periodo entre los tipos de negocio, sin las canceladas
 * y sólo con los negocios activos. Como mucho 5 tipos con nombre y «Otros», en gris.
 */
export function CategoryShareChart({ snapshot }: { snapshot: Pick<AnalyticsSnapshot, "businesses" | "categories"> }) {
  const { colors, steps } = useAnalyticsChartColors();
  const active = snapshot.businesses.filter((business) => business.status === "active");
  const parts = pieSlices(
    snapshot.categories.map((category) => ({
      key: category.id ?? "sin-tipo",
      label: category.name,
      value: active.filter((business) => business.category.id === category.id).reduce((total, business) => total + business.appointments, 0),
    })),
  );
  const tones = steps(parts.filter((part) => !part.other).length);
  const slices: DonutSlice[] = parts.map((part, index) => ({ ...part, color: part.other ? colors.previous : tones[index] }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Citas por tipo de negocio</CardTitle>
        <CardDescription>Sin las canceladas, de los negocios activos.</CardDescription>
      </CardHeader>
      <CardContent>
        <DonutChart label="Citas por tipo de negocio" slices={slices} head="Tipo" />
      </CardContent>
    </Card>
  );
}
