import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PlatformTotals } from "@/types";
import { useAnalyticsChartColors } from "./analytics-chart-colors";
import { DonutChart, type DonutSlice } from "./donut-chart";

/** Las fotos de antes de la spec 057 no traen estas cifras. */
function OldSnapshot() {
  return (
    <p className="flex h-44 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground">
      Estas cifras son de antes de las gráficas: salen en las de mañana.
    </p>
  );
}

/**
 * «Uso y valor» (spec 057, RF-020): cómo terminaron las citas del periodo. «Sin cerrar», en gris: ya pasaron y siguen
 * Pendientes o Confirmadas (no se sabe cómo terminaron).
 */
export function OutcomesChart({ platform }: { platform: PlatformTotals }) {
  const { colors, steps } = useAnalyticsChartColors();
  const outcomes = platform.outcomes;
  const [completed, noShow, cancelled] = steps(3);
  const slices: DonutSlice[] = outcomes
    ? [
        { key: "completed", label: "Atendidas", value: outcomes.completed, color: completed },
        { key: "noShow", label: "No asistió", value: outcomes.noShow, color: noShow },
        { key: "cancelled", label: "Canceladas", value: outcomes.cancelled, color: cancelled },
        { key: "unclosed", label: "Sin cerrar", value: outcomes.unclosed, color: colors.previous },
      ].filter((slice) => slice.value > 0)
    : [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cómo terminaron las citas</CardTitle>
        <CardDescription>Todas las del periodo. «Sin cerrar»: ya pasaron y siguen Pendientes o Confirmadas.</CardDescription>
      </CardHeader>
      <CardContent>{outcomes ? <DonutChart label="Cómo terminaron las citas" slices={slices} head="Cómo terminó" /> : <OldSnapshot />}</CardContent>
    </Card>
  );
}

/** «Uso y valor» (spec 057, RF-020): las citas reservadas desde la página frente a las que agendó el negocio. */
export function ChannelChart({ platform }: { platform: PlatformTotals }) {
  const { steps } = useAnalyticsChartColors();
  const [online, , panel] = steps(3);
  const booked = platform.booked;
  const slices: DonutSlice[] =
    booked === undefined
      ? []
      : [
          { key: "online", label: "Desde la página de reservas", value: platform.online, color: online },
          { key: "panel", label: "Agendadas por el negocio", value: Math.max(0, booked - platform.online), color: panel },
        ].filter((slice) => slice.value > 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Online frente al panel</CardTitle>
        <CardDescription>Las citas del periodo sin las canceladas, por quién las agendó.</CardDescription>
      </CardHeader>
      <CardContent>{booked === undefined ? <OldSnapshot /> : <DonutChart label="Citas online frente al panel" slices={slices} head="Quién la agendó" />}</CardContent>
    </Card>
  );
}
