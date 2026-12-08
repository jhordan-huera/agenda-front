import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, type TooltipContentProps } from "recharts";
import { ChartTable, TooltipBox } from "../../chart-parts";
import { formatCount, formatRate } from "../analytics-format";

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  color: string;
}

/** La separación entre partes: una línea del color de la tarjeta (en `style`: como atributo, `var()` no se pinta). */
const GAP = { stroke: "var(--card)", strokeWidth: 2 };

/**
 * El pastel de la analítica (spec 057): una dona con el total en el centro y, al lado (debajo en el celular), cada
 * parte con su cifra y su %. Alto fijo, sin animación, con su frase para los lectores de pantalla, la ayuda al pasar
 * el ratón y «Ver como tabla». Sin datos: «Sin citas en este periodo», del mismo alto.
 */
export function DonutChart({
  label,
  slices,
  unit = "citas",
  head = "Parte",
  format = formatCount,
  empty = "Sin citas en este periodo",
}: {
  /** Qué muestra, para la frase y la tabla: «Citas por tipo de negocio». */
  label: string;
  slices: DonutSlice[];
  /** Debajo del total: «citas», «negocios». */
  unit?: string;
  /** El título de la primera columna de la tabla. */
  head?: string;
  format?: (value: number) => string;
  empty?: string;
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const share = (value: number) => formatRate(total > 0 ? value / total : null);

  if (total === 0) {
    return <p className="flex h-44 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">{empty}</p>;
  }

  function DonutTooltip({ active, payload }: TooltipContentProps) {
    const slice = payload?.[0]?.payload as DonutSlice | undefined;
    if (!active || !slice) return null;
    return (
      <TooltipBox
        title={slice.label}
        lines={[
          { label: unit.charAt(0).toUpperCase() + unit.slice(1), value: format(slice.value), color: slice.color },
          { label: "Del total", value: share(slice.value), color: slice.color },
        ]}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid items-center gap-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <div
          className="relative mx-auto size-44"
          role="img"
          aria-label={`${label}: ${slices.map((slice) => `${slice.label}, ${format(slice.value)} (${share(slice.value)})`).join("; ")}. Total: ${format(total)} ${unit}.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="label"
                innerRadius="64%"
                outerRadius="100%"
                startAngle={90}
                endAngle={-270}
                isAnimationActive={false}
              >
                {slices.map((slice) => (
                  <Cell key={slice.key} fill={slice.color} style={GAP} />
                ))}
              </Pie>
              <Tooltip content={DonutTooltip} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
            <span className="text-xl font-semibold text-ink">{format(total)}</span>
            <span className="text-xs text-muted-foreground">{unit}</span>
          </div>
        </div>
        <ul className="min-w-0 space-y-1.5 text-sm" aria-hidden>
          {slices.map((slice) => (
            <li key={slice.key} className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: slice.color }} />
              <span className="min-w-0 flex-1 truncate" title={slice.label}>
                {slice.label}
              </span>
              <span className="font-medium tabular-nums">{format(slice.value)}</span>
              <span className="w-11 text-right text-xs text-muted-foreground tabular-nums">{share(slice.value)}</span>
            </li>
          ))}
        </ul>
      </div>
      <ChartTable head={[head, unit.charAt(0).toUpperCase() + unit.slice(1), "Del total"]} rows={slices.map((slice) => [slice.label, format(slice.value), share(slice.value)])} />
    </div>
  );
}
