import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, plural } from "@/lib/format";
import type { AnalyticsMonth, AnalyticsMonthPoint, AnalyticsRateKey } from "@/types";
import { ChartLegend, ChartTable, TooltipBox } from "../../chart-parts";
import { formatCount, formatRate, RATE_KEYS, RATE_LABELS } from "../analytics-format";
import { monthLabel, shortMonth } from "../analytics-period";
import { useAnalyticsChartColors } from "./analytics-chart-colors";
import { PickLayer } from "./chart-pick";
import { useChartPick } from "./use-chart-pick";

/**
 * Pestaña «Mes a mes» (spec 057, RF-013 a RF-016): los últimos 12 meses de la plataforma en cuatro tarjetas. En todas,
 * el mes en curso va más claro y dice «hasta hoy»; un mes sin preparar no tiene barra y su ayuda lo dice; el mes
 * elegido lleva una franja y su nombre en negrita; tocar un mes preparado lo elige (la pestaña no cambia).
 */

/** El mes en curso, más claro: sus cifras todavía crecen. */
const PARTIAL_OPACITY = 0.5;
/** La separación entre barras, del color de la tarjeta (en `style`: como atributo, `var()` no se pinta). */
const GAP = { stroke: "var(--card)", strokeWidth: 2 };
const ACTIVE_DOT = { style: { stroke: "var(--card)" } };
const USD = "USD";

interface Row {
  month: AnalyticsMonth;
  ready: boolean;
  partial: boolean;
  booked: number | null;
  online: number | null;
  panel: number | null;
  estimated: number | null;
  collected: number | null;
  otherCurrency: number;
  withAppointments: number | null;
  newBusinesses: number | null;
  newClients: number | null;
  rates: Record<AnalyticsRateKey, number | null> | null;
}

function toRows(series: AnalyticsMonthPoint[]): Row[] {
  return series.map((point) => {
    const totals = point.status === "ready" ? point.totals : null;
    return {
      month: point.month,
      ready: totals !== null,
      partial: point.partial,
      booked: totals?.booked ?? null,
      online: totals?.online ?? null,
      panel: totals ? totals.booked - totals.online : null,
      estimated: totals?.revenue.estimated ?? null,
      collected: totals?.revenue.collected ?? null,
      otherCurrency: totals?.revenue.otherCurrency ?? 0,
      withAppointments: totals?.businessesWithAppointments ?? null,
      newBusinesses: totals?.newBusinesses ?? null,
      newClients: totals?.newClients ?? null,
      rates: totals?.rates ?? null,
    };
  });
}

/** «Noviembre 2026» o «Diciembre 2026, hasta hoy». */
const rowTitle = (row: Pick<Row, "month" | "partial">) => `${monthLabel(row.month)}${row.partial ? ", hasta hoy" : ""}`;

/** Dos series en barras: el primer y el tercer tono de la gama, para que se distingan bien (spec 057). */
const twoTones = (steps: (n: number) => string[]): [string, string] => {
  const [first, , third] = steps(3);
  return [first, third];
};

/** «$1.240» en el eje: «$1,2 mil» desde mil. */
function compactMoney(value: number): string {
  if (Math.abs(value) < 1000) return `$${formatCount(value)}`;
  // Con un espacio que no parte la línea: el eje no la corta en «$4,5» y «mil».
  return `$${(Math.round(value / 100) / 10).toString().replace(".", ",")} mil`;
}

/** Lo que comparten las gráficas de la pestaña: los meses, cuál está elegido y qué hacer al tocar uno. */
interface MonthsChartProps {
  rows: Row[];
  selected: AnalyticsMonth | null;
  onSelect: (month: AnalyticsMonth) => void;
}

/** El mes del eje: «nov»; el elegido en negrita y el mes en curso con «hasta hoy» debajo. */
/**
 * Para que el eje mida «nov» y no «2026-11»: si los meses no caben (en el celular), salta algunos y deja siempre el
 * primero y el último.
 */
const monthName = (month: AnalyticsMonth) => shortMonth(month);

function monthTick(rows: Row[], selected: AnalyticsMonth | null, fill: string, withPartial = true) {
  return function MonthTick({ x, y, payload }: { x?: number | string; y?: number | string; payload?: { value?: unknown } }): ReactNode {
    const month = String(payload?.value ?? "");
    const row = rows.find((candidate) => candidate.month === month);
    const chosen = month === selected;
    return (
      <g transform={`translate(${x},${y})`}>
        <text dy={12} textAnchor="middle" fontSize={11} fill={fill} className={chosen ? "fill-foreground font-semibold" : undefined}>
          {shortMonth(month)}
        </text>
        {/* En dos líneas, centradas bajo su mes: a lo ancho chocaría con el mes de al lado. */}
        {withPartial && row?.partial && (
          <text textAnchor="middle" fontSize={10} fill={fill}>
            <tspan x={0} dy={25}>
              hasta
            </tspan>
            <tspan x={0} dy={11}>
              hoy
            </tspan>
          </text>
        )}
      </g>
    );
  };
}

/** La ayuda de un mes: sus cifras o «Sin preparar». */
function monthTooltip(rows: Row[], pending: string, lines: (row: Row) => { label: string; value: ReactNode; color: string }[]) {
  return function MonthTooltip({ active, label }: TooltipContentProps) {
    const row = rows.find((candidate) => candidate.month === label);
    if (!active || !row) return null;
    return <TooltipBox title={rowTitle(row)} lines={row.ready ? lines(row) : [{ label: "Sin preparar", value: "—", color: pending }]} />;
  };
}

/** Tocar un mes preparado lo elige: en cualquier parte de su columna, también sobre su nombre en el eje. */
function useMonthPick(rows: Row[], onSelect: (month: AnalyticsMonth) => void) {
  return useChartPick<AnalyticsMonth>((month) => {
    if (rows.find((row) => row.month === month)?.ready) onSelect(month);
  });
}

/** La franja del mes elegido, detrás de las barras y las líneas. */
function selectedArea(rows: Row[], selected: AnalyticsMonth | null, fill: string) {
  if (!selected || !rows.some((row) => row.month === selected)) return null;
  return <ReferenceArea x1={selected} x2={selected} fill={fill} fillOpacity={0.45} ifOverflow="hidden" />;
}

/** Las barras de un mes: más claras en el mes en curso, separadas por una línea del color de la tarjeta. */
const barCells = (rows: Row[], color: string) =>
  rows.map((row) => <Cell key={row.month} fill={color} fillOpacity={row.partial ? PARTIAL_OPACITY : 1} style={GAP} />);

const valueOr = (value: number | null, format: (value: number) => string) => (value === null ? "Sin preparar" : format(value));

/** El resumen de una gráfica para los lectores de pantalla: los meses preparados con sus cifras. */
const describe = (rows: Row[], text: (row: Row) => string) =>
  rows
    .filter((row) => row.ready)
    .map((row) => `${rowTitle(row)}: ${text(row)}`)
    .join("; ");

function BookedChart({ rows, selected, onSelect }: MonthsChartProps) {
  const { colors, axisTick, steps } = useAnalyticsChartColors();
  const [online, panel] = twoTones(steps);
  const pick = useMonthPick(rows, onSelect);
  return (
    <Card>
      <CardHeader className="gap-3">
        <div>
          <CardTitle>Citas por mes</CardTitle>
          <CardDescription>Sin las canceladas: las reservadas desde la página y las que agendó el negocio.</CardDescription>
        </div>
        <ChartLegend
          items={[
            { label: "Online", color: online, square: true },
            { label: "Del panel", color: panel, square: true },
          ]}
        />
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          className="h-56 cursor-pointer"
          onClick={pick.onClick}
          role="img"
          aria-label={`Citas por mes. ${describe(rows, (row) => `${formatCount(row.booked ?? 0)} citas, ${formatCount(row.online ?? 0)} online`)}.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -4 }}>
              <CartesianGrid vertical={false} stroke={colors.grid} />
              {selectedArea(rows, selected, colors.soft)}
              <PickLayer register={pick.register} />
              <XAxis dataKey="month" tickFormatter={monthName} interval="preserveStartEnd" minTickGap={2} height={46} tickLine={false} axisLine={{ stroke: colors.axis }} tick={monthTick(rows, selected, axisTick.fill)} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={40} tickFormatter={formatCount} />
              <Tooltip
                cursor={{ fill: colors.cursor }}
                content={monthTooltip(rows, colors.previous, (row) => [
                  { label: "Online", value: formatCount(row.online ?? 0), color: online },
                  { label: "Del panel", value: formatCount(row.panel ?? 0), color: panel },
                  { label: "Total", value: formatCount(row.booked ?? 0), color: "transparent" },
                ])}
              />
              <Bar dataKey="online" stackId="citas" maxBarSize={24} isAnimationActive={false}>
                {barCells(rows, online)}
              </Bar>
              <Bar dataKey="panel" stackId="citas" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
                {barCells(rows, panel)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ChartTable
          head={["Mes", "Citas", "Online", "Del panel"]}
          rows={rows.map((row) => [rowTitle(row), valueOr(row.booked, formatCount), valueOr(row.online, formatCount), valueOr(row.panel, formatCount)])}
        />
      </CardContent>
    </Card>
  );
}

/** «+2 pts frente a oct», «−3 pts frente a oct» o «igual que oct» (puntos: la diferencia de dos %). */
function rateChange(last: Row | undefined, previous: Row | undefined, key: AnalyticsRateKey): string | null {
  const now = last?.rates?.[key];
  const before = previous?.rates?.[key];
  if (now === null || now === undefined || before === null || before === undefined || !previous) return null;
  const points = Math.round(now * 100) - Math.round(before * 100);
  if (points === 0) return `igual que ${shortMonth(previous.month)}`;
  return `${points > 0 ? "+" : "−"}${Math.abs(points)} pts frente a ${shortMonth(previous.month)}`;
}

/** Una tasa en su gráfica pequeña: los meses cerrados en línea llena y el mes en curso, punteado. */
function RateChart({ rateKey, rows, selected, onSelect }: MonthsChartProps & { rateKey: AnalyticsRateKey }) {
  const { colors, axisTick } = useAnalyticsChartColors();
  const pick = useMonthPick(rows, onSelect);
  const closed = rows.filter((row) => row.ready && !row.partial && row.rates?.[rateKey] != null);
  const last = closed.at(-1);
  const previous = closed.at(-2);
  const lastIndex = rows.findIndex((row) => row.month === last?.month);
  const data = rows.map((row, index) => {
    const value = row.rates?.[rateKey] ?? null;
    return {
      month: row.month,
      closed: row.partial ? null : value,
      // El tramo punteado: del último mes cerrado (si es el anterior) al mes en curso.
      current: row.partial || (index === lastIndex && rows[index + 1]?.partial) ? value : null,
    };
  });
  const change = rateChange(last, previous, rateKey);
  const label = RATE_LABELS[rateKey];
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <p className="text-sm font-medium">{label}</p>
        {last && (
          <p className="text-xs text-muted-foreground tabular-nums">
            <span className="text-sm font-semibold text-foreground">{formatRate(last.rates?.[rateKey] ?? null)}</span> en {shortMonth(last.month)}
            {change && ` · ${change}`}
          </p>
        )}
      </div>
      <div
        className="h-28 cursor-pointer"
        onClick={pick.onClick}
        role="img"
        aria-label={`${label} por mes. ${describe(rows, (row) => formatRate(row.rates?.[rateKey] ?? null))}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -4 }}>
            <CartesianGrid vertical={false} stroke={colors.grid} />
            {selectedArea(rows, selected, colors.soft)}
            <PickLayer register={pick.register} />
            <XAxis
              dataKey="month"
              tick={axisTick}
              tickFormatter={(month: string) => shortMonth(month)}
              tickLine={false}
              axisLine={{ stroke: colors.axis }}
              interval="preserveStartEnd"
              minTickGap={8}
            />
            <YAxis
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              width={48}
              tickCount={3}
              domain={[0, (max: number) => Math.max(0.1, Math.ceil(max * 10) / 10)]}
              tickFormatter={(value: number) => formatRate(value)}
            />
            <Tooltip
              cursor={{ stroke: colors.axis }}
              content={monthTooltip(rows, colors.previous, (row) => [{ label, value: formatRate(row.rates?.[rateKey] ?? null), color: colors.series }])}
            />
            <Line
              dataKey="current"
              stroke={colors.series}
              strokeWidth={2}
              strokeDasharray="4 4"
              strokeOpacity={PARTIAL_OPACITY + 0.2}
              dot={{ r: 3, fill: colors.series, fillOpacity: PARTIAL_OPACITY, strokeWidth: 0 }}
              activeDot={ACTIVE_DOT}
              isAnimationActive={false}
            />
            <Line
              dataKey="closed"
              stroke={colors.series}
              strokeWidth={2}
              dot={{ r: 3, fill: colors.series, strokeWidth: 0 }}
              activeDot={ACTIVE_DOT}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function RatesCard(props: MonthsChartProps) {
  const { rows } = props;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Las tasas, mes a mes</CardTitle>
        <CardDescription>Con todas las citas de la plataforma juntas. El mes en curso va punteado: todavía cambia.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {RATE_KEYS.map((key) => (
            <RateChart key={key} rateKey={key} {...props} />
          ))}
        </div>
        <ChartTable
          head={["Mes", ...RATE_KEYS.map((key) => RATE_LABELS[key])]}
          rows={rows.map((row) => [rowTitle(row), ...RATE_KEYS.map((key) => (row.ready ? formatRate(row.rates?.[key] ?? null) : "Sin preparar"))])}
        />
      </CardContent>
    </Card>
  );
}

function RevenueChart({ rows, selected, onSelect }: MonthsChartProps) {
  const { colors, axisTick, steps } = useAnalyticsChartColors();
  const [estimated, collected] = twoTones(steps);
  const pick = useMonthPick(rows, onSelect);
  const otherCurrency = Math.max(0, ...rows.map((row) => row.otherCurrency));
  const money = (value: number) => formatCurrency(value, USD);
  return (
    <Card>
      <CardHeader className="gap-3">
        <div>
          <CardTitle>Ingresos por mes</CardTitle>
          <CardDescription>
            En dólares: lo estimado con el precio de las citas atendidas y lo que se marcó como cobrado.
            {otherCurrency > 0 && ` Los negocios en otra moneda (${plural(otherCurrency, "negocio", "negocios")}) no se suman.`}
          </CardDescription>
        </div>
        <ChartLegend
          items={[
            { label: "Estimados", color: estimated, square: true },
            { label: "Cobrados", color: collected, square: true },
          ]}
        />
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          className="h-56 cursor-pointer"
          onClick={pick.onClick}
          role="img"
          aria-label={`Ingresos por mes. ${describe(rows, (row) => `${money(row.estimated ?? 0)} estimados y ${money(row.collected ?? 0)} cobrados`)}.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 4 }} barGap={2}>
              <CartesianGrid vertical={false} stroke={colors.grid} />
              {selectedArea(rows, selected, colors.soft)}
              <PickLayer register={pick.register} />
              <XAxis dataKey="month" tickFormatter={monthName} interval="preserveStartEnd" minTickGap={2} height={46} tickLine={false} axisLine={{ stroke: colors.axis }} tick={monthTick(rows, selected, axisTick.fill)} />
              <YAxis tick={axisTick} tickLine={false} axisLine={false} width={72} tickFormatter={compactMoney} />
              <Tooltip
                cursor={{ fill: colors.cursor }}
                content={monthTooltip(rows, colors.previous, (row) => [
                  { label: "Estimados", value: money(row.estimated ?? 0), color: estimated },
                  { label: "Cobrados", value: money(row.collected ?? 0), color: collected },
                ])}
              />
              <Bar dataKey="estimated" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false}>
                {barCells(rows, estimated)}
              </Bar>
              <Bar dataKey="collected" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false}>
                {barCells(rows, collected)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ChartTable
          head={["Mes", "Estimados", "Cobrados"]}
          rows={rows.map((row) => [rowTitle(row), valueOr(row.estimated, money), valueOr(row.collected, money)])}
        />
      </CardContent>
    </Card>
  );
}

function GrowthCard({ rows, selected, onSelect }: MonthsChartProps) {
  const { colors, axisTick, steps } = useAnalyticsChartColors();
  const [active, created] = twoTones(steps);
  const pickBusinesses = useMonthPick(rows, onSelect);
  const pickClients = useMonthPick(rows, onSelect);
  return (
    <Card>
      <CardHeader className="gap-3">
        <div>
          <CardTitle>Negocios y pacientes</CardTitle>
          <CardDescription>Negocios activos con alguna cita en el mes y negocios nuevos; abajo, los pacientes nuevos, que van en otra escala.</CardDescription>
        </div>
        <ChartLegend
          items={[
            { label: "Con citas", color: active, square: true },
            { label: "Nuevos", color: created, square: true },
          ]}
        />
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          className="h-44 cursor-pointer"
          onClick={pickBusinesses.onClick}
          role="img"
          aria-label={`Negocios por mes. ${describe(rows, (row) => `${formatCount(row.withAppointments ?? 0)} con citas y ${formatCount(row.newBusinesses ?? 0)} nuevos`)}.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -4 }} barGap={2}>
              <CartesianGrid vertical={false} stroke={colors.grid} />
              {selectedArea(rows, selected, colors.soft)}
              <PickLayer register={pickBusinesses.register} />
              <XAxis dataKey="month" tickFormatter={monthName} interval="preserveStartEnd" minTickGap={2} height={46} tickLine={false} axisLine={{ stroke: colors.axis }} tick={monthTick(rows, selected, axisTick.fill)} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={40} tickFormatter={formatCount} />
              <Tooltip
                cursor={{ fill: colors.cursor }}
                content={monthTooltip(rows, colors.previous, (row) => [
                  { label: "Con citas", value: formatCount(row.withAppointments ?? 0), color: active },
                  { label: "Nuevos", value: formatCount(row.newBusinesses ?? 0), color: created },
                ])}
              />
              <Bar dataKey="withAppointments" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false}>
                {barCells(rows, active)}
              </Bar>
              <Bar dataKey="newBusinesses" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false}>
                {barCells(rows, created)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium">Pacientes nuevos</p>
          <div
            className="h-32 cursor-pointer"
            onClick={pickClients.onClick}
            role="img"
            aria-label={`Pacientes nuevos por mes. ${describe(rows, (row) => formatCount(row.newClients ?? 0))}.`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 6, right: 8, bottom: 0, left: -4 }}>
                <CartesianGrid vertical={false} stroke={colors.grid} />
                {selectedArea(rows, selected, colors.soft)}
                <PickLayer register={pickClients.register} />
                <XAxis dataKey="month" tickFormatter={monthName} interval="preserveStartEnd" minTickGap={2} height={46} tickLine={false} axisLine={{ stroke: colors.axis }} tick={monthTick(rows, selected, axisTick.fill)} />
                <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={40} tickCount={3} tickFormatter={formatCount} />
                <Tooltip
                  cursor={{ fill: colors.cursor }}
                  content={monthTooltip(rows, colors.previous, (row) => [{ label: "Pacientes nuevos", value: formatCount(row.newClients ?? 0), color: colors.series }])}
                />
                <Bar dataKey="newClients" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
                  {barCells(rows, colors.series)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <ChartTable
          head={["Mes", "Negocios con citas", "Negocios nuevos", "Pacientes nuevos"]}
          rows={rows.map((row) => [
            rowTitle(row),
            valueOr(row.withAppointments, formatCount),
            valueOr(row.newBusinesses, formatCount),
            valueOr(row.newClients, formatCount),
          ])}
        />
      </CardContent>
    </Card>
  );
}

export function MonthsTab({
  series,
  selected,
  onSelect,
}: {
  /** Los meses de `/admin/analytics/months`, del más viejo al más reciente. */
  series: AnalyticsMonthPoint[];
  /** El mes elegido arriba (null con 30 o 90 días). */
  selected: AnalyticsMonth | null;
  onSelect: (month: AnalyticsMonth) => void;
}) {
  const rows = toRows(series);
  if (!rows.some((row) => row.ready)) {
    return (
      <p className="flex h-44 items-center justify-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground">
        Los meses se preparan cada mañana, después de las 06:00. Vuelve en unos minutos.
      </p>
    );
  }
  const props = { rows, selected, onSelect };
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        De {monthLabel(rows[0].month).toLowerCase()} a {monthLabel(rows.at(-1)!.month).toLowerCase()}. Toca un mes para verlo en las demás pestañas.
      </p>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-start">
        <BookedChart {...props} />
        <RatesCard {...props} />
        <RevenueChart {...props} />
        <GrowthCard {...props} />
      </div>
    </div>
  );
}

/** Mientras llegan los meses: las cuatro tarjetas del mismo alto, para que nada salte. */
export function MonthsTabSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Cargando los meses">
      <Skeleton className="h-5 w-full max-w-md" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-start">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-[25rem] rounded-xl" />
        ))}
      </div>
    </div>
  );
}
