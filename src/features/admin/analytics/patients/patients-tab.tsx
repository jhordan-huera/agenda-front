import { useContext, useState } from "react";
import { toast } from "sonner";
import { ChartNoAxesCombined, Download, Loader2 } from "@/components/icons";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { saveFile } from "@/features/data-export/download-data";
import { safeFileName } from "@/features/data-export/file-names";
import { DemandHeatmap } from "@/features/reports/demand-heatmap";
import { useAdminAnalyticsPatients } from "@/hooks/queries/use-admin";
import { formatCurrency, plural } from "@/lib/format";
import type { AnalyticsMonth, AnalyticsPeriod, ISODate, PatientsPeriod } from "@/types";
import { FIGURE_ROW, FigureCard, FigureChip, FigureRowSkeleton, ShareBar } from "../../figure-card";
import { Sparkline } from "../../overview/sparkline";
import { formatCount, formatRate } from "../analytics-format";
import { PanelEnteringContext } from "../analytics-motion";
import { monthLabel, periodKey } from "../analytics-period";
import { useAnalyticsChartColors } from "../charts/analytics-chart-colors";
import { AverageChart, FunnelCard, RegisteredChart, RevenueChart, ServicesCard, VisitorsChart, VisitsCard } from "./patients-charts";
import { PatientsTable } from "./patients-table";
import { averageOf, demandMap, funnelSteps, share, summarize, type PatientsSummary } from "./patients-view";

const ALL = "todos";
const TWO = "grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-2";

/** Las ocho cifras, en dos filas: los pacientes y las citas. */
function Figures({ summary, sinceStart, current }: { summary: PatientsSummary; sinceStart: boolean; current: AnalyticsMonth }) {
  const { colors } = useAnalyticsChartColors();
  const line = (values: number[]) => <Sparkline values={values} color={colors.series} fill={colors.soft} className="h-8" />;
  const bar = (part: number, whole: number) => <ShareBar share={share(part, whole) ?? 0} className="my-3" />;
  // Sin el mes en curso: recién empezado, parecería una caída.
  const closedMonths = summary.months.filter((row) => row.month !== current);
  const closed = summary.completed + summary.noShow;
  const all = summary.booked + summary.cancelled;
  return (
    <>
      <section aria-label="Pacientes" className={FIGURE_ROW}>
        <FigureCard
          label="Registrados"
          value={formatCount(summary.totalRegistered)}
          chip={!sinceStart && <FigureChip>+{formatCount(summary.registered)} en el periodo</FigureChip>}
          spoken="Todos los pacientes que tienen los negocios"
        >
          {line(summary.months.map((row) => row.totalRegistered))}
        </FigureCard>
        <FigureCard label="Atendidos" value={formatCount(summary.attended)} chip={sinceStart && <FigureChip>{formatRate(share(summary.attended, summary.totalRegistered))}</FigureChip>} spoken="Con alguna cita atendida">
          {sinceStart ? bar(summary.attended, summary.totalRegistered) : line(closedMonths.map((row) => row.firstTime + row.returning))}
        </FigureCard>
        <FigureCard label="Han vuelto" value={formatCount(summary.returned)} chip={<FigureChip>{formatRate(share(summary.returned, summary.attended))}</FigureChip>} spoken={`De ${summary.attended} atendidos`}>
          {bar(summary.returned, summary.attended)}
        </FigureCard>
        <FigureCard label="Con próxima cita" value={formatCount(summary.upcoming)} chip={<FigureChip>hoy</FigureChip>} spoken={`De ${summary.totalRegistered} registrados`}>
          {bar(summary.upcoming, summary.totalRegistered)}
        </FigureCard>
      </section>
      <section aria-label="Citas e ingresos" className={FIGURE_ROW}>
        <FigureCard label="Ganado en citas" value={formatCurrency(Math.round(summary.revenue), summary.currency)} spoken={`En ${plural(summary.completed, "cita atendida", "citas atendidas")}`}>
          {line(closedMonths.map((row) => row.revenue))}
        </FigureCard>
        <FigureCard label="Ganado por cita" value={summary.average === null ? "—" : formatCurrency(summary.average, summary.currency)}>
          {line(closedMonths.map((row) => averageOf(row) ?? 0))}
        </FigureCard>
        <FigureCard label="Reservas online" value={formatCount(summary.online)} chip={<FigureChip>{formatRate(share(summary.online, summary.booked))}</FigureChip>} spoken={`De ${plural(summary.booked, "cita", "citas")}`}>
          {bar(summary.online, summary.booked)}
        </FigureCard>
        <FigureCard label="No asistieron" value={formatCount(summary.noShow)} chip={<FigureChip>{formatRate(share(summary.noShow, closed))}</FigureChip>} spoken={`Y ${plural(summary.cancelled, "cancelada", "canceladas")} de ${all}`}>
          {bar(summary.noShow, closed)}
        </FigureCard>
      </section>
    </>
  );
}

/**
 * «Pacientes e ingresos» (spec 084): cuántos pacientes hay registrados, cuántos han vuelto y cuánto se gana por cita, de todos los negocios o
 * de uno, desde el inicio o en el periodo de la página. Las gráficas por mes muestran siempre el último año. Sólo cifras: nunca quién es
 * cada paciente.
 */
export function PatientsTab({ period, today }: { period: AnalyticsPeriod; today: ISODate }) {
  const [sinceStart, setSinceStart] = useState(true);
  const [chosen, setChosen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const entering = useContext(PanelEnteringContext);
  const requested: PatientsPeriod = sinceStart ? "all" : (periodKey(period) as PatientsPeriod);
  const patients = useAdminAnalyticsPatients(requested);

  if (patients.isPending) {
    return (
      <div className="space-y-3 sm:space-y-4">
        <Skeleton className="h-9 w-full rounded-lg sm:w-96" />
        <FigureRowSkeleton />
        <FigureRowSkeleton />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }
  if (patients.isError) return <ErrorState onRetry={() => patients.refetch()} />;
  if (!patients.data || patients.data.businesses.length === 0) {
    return (
      <EmptyState
        icon={ChartNoAxesCombined}
        title="Las cifras se preparan cada mañana"
        description="Los pacientes y los ingresos de cada negocio salen en la próxima preparación."
      />
    );
  }

  const { businesses } = patients.data;
  const business = businesses.find((item) => item.id === chosen) ?? null;
  const shown = business ? [business] : businesses;
  const summary = summarize(shown);
  const periodName = "month" in period ? monthLabel(period.month) : `Últimos ${period.days} días`;
  const charts = { months: summary.months, current: today.slice(0, 7), currency: summary.currency };

  const download = async () => {
    setSaving(true);
    try {
      const scope = safeFileName(business?.name ?? "todos", "negocio");
      saveFile(await patientsFile(), `pacientes-e-ingresos-${scope}-${sinceStart ? "desde-el-inicio" : requested}-${today}.xlsx`);
    } catch {
      toast.error("No se pudo preparar el Excel. Inténtalo otra vez.");
    } finally {
      setSaving(false);
    }
  };
  const patientsFile = async () => (await import("./patients-export")).patientsFile(shown, summary);

  return (
    <div className="space-y-3 sm:space-y-4" data-still={entering ? undefined : ""}>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={business?.id ?? ALL} onValueChange={(value) => setChosen(value === ALL ? null : value)}>
          <SelectTrigger aria-label="Negocio" className="w-full min-w-0 bg-background sm:w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" className="max-w-[calc(100vw-2rem)]">
            <SelectItem value={ALL}>Todos los negocios</SelectItem>
            {businesses.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Tabs value={sinceStart ? "inicio" : "periodo"} onValueChange={(value) => setSinceStart(value === "inicio")} className="max-sm:w-full">
          <TabsList aria-label="Desde cuándo" className="max-sm:w-full">
            <TabsTrigger value="inicio" className="px-3 max-[340px]:px-1 max-[340px]:text-xs">
              Desde el inicio
            </TabsTrigger>
            <TabsTrigger value="periodo" className="px-3 max-[340px]:px-1 max-[340px]:text-xs">
              {periodName}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Button variant="outline" onClick={download} disabled={saving} className="max-sm:w-full sm:ml-auto">
          {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
          Descargar Excel
        </Button>
      </div>

      {shown.every((item) => item.figures === null) ? (
        <EmptyState icon={ChartNoAxesCombined} title="Ese mes no tiene cifras de pacientes" description="Es de antes de la primera cita. Elige otro mes o «Desde el inicio»." />
      ) : (
        <>
          <Figures summary={summary} sinceStart={sinceStart} current={charts.current} />
          {summary.otherCurrency > 0 && (
            <p className="text-xs text-muted-foreground">
              Los ingresos suman sólo los negocios en {summary.currency}: {plural(summary.otherCurrency, "negocio usa", "negocios usan")} otra moneda.
            </p>
          )}
          <div className={TWO}>
            <RegisteredChart {...charts} />
            <VisitorsChart {...charts} />
          </div>
          <div className={TWO}>
            <RevenueChart {...charts} />
            <AverageChart {...charts} average={summary.average} />
          </div>
          <div className={TWO}>
            <ServicesCard services={summary.services} currency={summary.currency} />
            <FunnelCard steps={funnelSteps(summary, sinceStart)} />
          </div>
          <div className={TWO}>
            <DemandHeatmap heatmap={demandMap(summary.demand)} />
            <VisitsCard visits={summary.visits} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Cada negocio</CardTitle>
              <CardDescription>De más a menos ganado. «Ganado» es lo de sus citas atendidas, no lo que te pagan a ti. Toca uno para ver sólo lo suyo.</CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <PatientsTable businesses={businesses} selected={business?.id ?? null} onSelect={setChosen} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
