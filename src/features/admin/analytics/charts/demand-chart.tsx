import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CategoryAnalytics, DayOfWeek } from "@/types";
import { TooltipBox } from "../../chart-parts";
import { dayName, formatCount, hourLabel } from "../analytics-format";
import { CHART_ANIMATION_MS, useChartAnimation } from "../analytics-motion";
import { demandOf } from "../analytics-period";
import { useAnalyticsChartColors } from "./analytics-chart-colors";

const ALL = "todos";
const NO_TYPE = "sin-tipo";

/** «lun», «mar»… en el eje; el nombre entero en la ayuda. */
const shortDay = (day: DayOfWeek) => dayName(day).slice(0, 3).toLowerCase();

interface Point {
  key: string;
  tick: string;
  title: string;
  appointments: number;
}

function DemandBars({ title, points, label }: { title: string; points: Point[]; label: string }) {
  const { colors, axisTick } = useAnalyticsChartColors();
  const animate = useChartAnimation();
  const busiest = points.reduce<Point | null>((top, point) => (point.appointments > (top?.appointments ?? 0) ? point : top), null);
  // La barra de más demanda, del color del panel; las demás, del mismo color más suave (en claro y en oscuro).

  function DemandTooltip({ active, payload }: TooltipContentProps) {
    const point = payload?.[0]?.payload as Point | undefined;
    if (!active || !point) return null;
    return <TooltipBox title={point.title} lines={[{ label: "Citas", value: formatCount(point.appointments), color: colors.series }]} />;
  }

  return (
    <div className="min-w-0 space-y-1">
      <h3 className="text-sm font-semibold">{title}</h3>
      {points.length === 0 ? (
        <p className="flex h-40 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">Sin citas en este periodo</p>
      ) : (
        <div
          className="h-40"
          role="img"
          aria-label={`${label}: ${points.map((point) => `${point.title}, ${formatCount(point.appointments)}`).join("; ")}.${busiest ? ` Más demanda: ${busiest.title}.` : ""}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} margin={{ top: 16, right: 4, bottom: 0, left: -4 }}>
              <CartesianGrid vertical={false} stroke={colors.grid} />
              <XAxis dataKey="tick" tick={axisTick} tickLine={false} axisLine={{ stroke: colors.axis }} interval="preserveStartEnd" minTickGap={4} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={32} tickCount={4} tickFormatter={formatCount} />
              <Tooltip content={DemandTooltip} cursor={{ fill: colors.cursor }} />
              <Bar dataKey="appointments" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={animate} animationDuration={CHART_ANIMATION_MS}>
                {points.map((point) => (
                  <Cell key={point.key} fill={colors.series} fillOpacity={point === busiest ? 1 : 0.45} />
                ))}
                <LabelList
                  dataKey="appointments"
                  position="top"
                  fontSize={10}
                  fill={axisTick.fill}
                  formatter={(value: unknown) => (Number(value) > 0 ? formatCount(Number(value)) : "")}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/**
 * «Demanda» (spec 057, RF-018; spec 066): las citas del periodo por día de la semana (de lunes a domingo) y por hora de
 * inicio, de todos los tipos juntos o de uno. Cada barra lleva su cifra encima; la de más demanda va en el color del
 * panel. Las fotos de antes de la 057 no traen la demanda entera: lo dice.
 */
export function DemandChart({ categories }: { categories: CategoryAnalytics[] }) {
  const [type, setType] = useState(ALL);
  const chosen = type === ALL ? null : categories.find((category) => (category.id ?? NO_TYPE) === type);
  // Si el tipo elegido ya no está (otro periodo), vuelve a todos.
  const demand = demandOf(categories, type === ALL || !chosen ? "all" : chosen.id);
  const days: Point[] = (demand?.days ?? []).map((item) => ({
    key: String(item.day),
    tick: shortDay(item.day),
    title: dayName(item.day),
    appointments: item.appointments,
  }));
  const hours: Point[] = (demand?.hours ?? []).map((item) => ({
    key: String(item.hour),
    tick: String(item.hour).padStart(2, "0"),
    title: `Desde las ${hourLabel(item.hour)}`,
    appointments: item.appointments,
  }));
  const empty = days.every((point) => point.appointments === 0);

  return (
    <Card className="h-full">
      <CardHeader className="gap-3 sm:grid-cols-[1fr_auto]">
        <div>
          <CardTitle>Demanda</CardTitle>
          <CardDescription>Cuándo empiezan las citas.</CardDescription>
        </div>
        <Select value={chosen ? type : ALL} onValueChange={setType}>
          <SelectTrigger aria-label="Tipo de negocio de la demanda" className="w-full bg-background sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            <SelectItem value={ALL}>Todos los tipos</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id ?? NO_TYPE} value={category.id ?? NO_TYPE}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {!demand ? (
          <p className="flex h-40 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground">
            Estas cifras son de antes de las gráficas: la demanda por día y por hora sale en las de mañana.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <DemandBars title="Por día de la semana" label="Citas por día de la semana" points={empty ? [] : days} />
            <DemandBars title="Por hora de inicio" label="Citas por hora de inicio" points={hours} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
