import type { CSSProperties } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { PlatformTotals } from "@/types";
import { formatCount, formatRate } from "../analytics-format";
import { growDelay } from "../analytics-motion";
import { useAnalyticsChartColors } from "./analytics-chart-colors";

/** «1 cita» o «294 citas». */
const citas = (total: number) => `${formatCount(total)} ${total === 1 ? "cita" : "citas"}`;

interface Part {
  key: string;
  label: string;
  value: number;
  color: string;
}

/**
 * Una barra partida con su leyenda: cada parte con su cifra y su % (spec 066, sin donas). Las partes en 0 no se dibujan
 * pero siguen en la leyenda.
 */
function SplitBar({ title, parts }: { title: string; parts: Part[] }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const share = (value: number) => formatRate(total > 0 ? value / total : null);
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="text-xs text-muted-foreground tabular-nums">{citas(total)}</span>
      </div>
      {total === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-3 text-center text-sm text-muted-foreground">Sin citas en este periodo</p>
      ) : (
        <>
          <div
            className="flex h-3 gap-0.5 overflow-hidden rounded-full"
            role="img"
            aria-label={`${title}: ${parts.map((part) => `${part.label}, ${formatCount(part.value)} (${share(part.value)})`).join("; ")}.`}
          >
            {parts
              .filter((part) => part.value > 0)
              .map((part, index) => (
                <span
                  key={part.key}
                  className="analytics-grow-x h-full"
                  style={{ width: `${(part.value / total) * 100}%`, backgroundColor: part.color, ["--delay" as string]: growDelay(index * 2) } as CSSProperties}
                />
              ))}
          </div>
          <ul className={cn("grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm", parts.length > 2 && "sm:grid-cols-2")} aria-hidden>
            {parts.map((part) => (
              <li key={part.key} className="flex items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: part.color }} />
                <span className="min-w-0 flex-1 truncate">{part.label}</span>
                <span className="font-semibold tabular-nums">{formatCount(part.value)}</span>
                <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{share(part.value)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/**
 * «Las citas del periodo» (spec 057, RF-020; en barras partidas, spec 066): cómo terminaron todas las del periodo
 * («Sin cerrar», en gris: ya pasaron y siguen Pendientes o Confirmadas) y quién agendó las que no se cancelaron: la página
 * de reservas o el negocio. Las fotos de antes de la spec 057 no traen estas cifras.
 */
export function PeriodAppointmentsCard({ platform }: { platform: PlatformTotals }) {
  const { colors, steps } = useAnalyticsChartColors();
  const [first, second, third] = steps(3);
  const { outcomes, booked } = platform;
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Las citas del periodo</CardTitle>
        <CardDescription>Cómo terminaron y quién las agendó.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {!outcomes || booked === undefined ? (
          <p className="flex h-44 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground">
            Estas cifras son de antes de las gráficas: salen en las de mañana.
          </p>
        ) : (
          <>
            <SplitBar
              title="Cómo terminaron"
              parts={[
                { key: "completed", label: "Atendidas", value: outcomes.completed, color: first },
                { key: "noShow", label: "No asistió", value: outcomes.noShow, color: second },
                { key: "cancelled", label: "Canceladas", value: outcomes.cancelled, color: third },
                { key: "unclosed", label: "Sin cerrar", value: outcomes.unclosed, color: colors.previous },
              ]}
            />
            <SplitBar
              title="Quién las agendó"
              parts={[
                { key: "online", label: "Página de reservas", value: platform.online, color: third },
                { key: "panel", label: "El negocio", value: Math.max(0, booked - platform.online), color: first },
              ]}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
