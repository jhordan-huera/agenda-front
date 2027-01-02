import { useContext, useState } from "react";
import { toast } from "sonner";
import { ChartNoAxesCombined, Download, Loader2 } from "@/components/icons";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { saveFile } from "@/features/data-export/download-data";
import { safeFileName } from "@/features/data-export/file-names";
import { DemandHeatmap } from "@/features/reports/demand-heatmap";
import { useAdminAnalyticsPatients } from "@/hooks/queries/use-admin";
import { plural } from "@/lib/format";
import type { AnalyticsPeriod, ISODate, PatientsPeriod } from "@/types";
import { PanelEnteringContext } from "../analytics-motion";
import { periodKey } from "../analytics-period";
import { AverageChart, FunnelCard, RevenueChart, ServicesCard, VisitorsChart, VisitsCard } from "./patients-charts";
import { PatientsTable } from "./patients-table";
import { demandMap, funnelSteps, summarize } from "./patients-view";
import { PulsePanel } from "./pulse-panel";

const TWO = "grid grid-cols-1 gap-x-10 gap-y-8 @[46rem]:grid-cols-2";

/** El panel del Pulso: una sola superficie, en el modo y con los colores que tenga puestos el sistema. */
const STAGE = "pulse-stage @container rounded-2xl bg-card p-4 text-card-foreground ring-1 ring-foreground/10 sm:p-7";

interface PatientsTabProps {
  /** null: desde el inicio. */
  period: AnalyticsPeriod | null;
  today: ISODate;
  /** El negocio elegido; null: todos. */
  selected: string | null;
  onSelect: (id: string | null) => void;
}

/**
 * El «Resumen» de la analítica (specs 084 y 085): el Pulso y, debajo, con su mismo fondo y sin cajas, quiénes vinieron, cuánto se gana y cuándo
 * piden las citas, de todos los negocios o de uno. Las gráficas por mes muestran siempre el último año. Sólo cifras: nunca quién es cada
 * paciente.
 */
export function PatientsTab({ period, today, selected, onSelect }: PatientsTabProps) {
  const [saving, setSaving] = useState(false);
  const entering = useContext(PanelEnteringContext);
  const sinceStart = period === null;
  const requested: PatientsPeriod = sinceStart ? "all" : (periodKey(period) as PatientsPeriod);
  const patients = useAdminAnalyticsPatients(requested);

  if (patients.isPending) return <Skeleton className="h-[42rem] rounded-2xl" />;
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
  const business = businesses.find((item) => item.id === selected) ?? null;
  const shown = business ? [business] : businesses;
  const summary = summarize(shown);
  const charts = { months: summary.months, current: today.slice(0, 7), currency: summary.currency };

  const download = async () => {
    setSaving(true);
    try {
      const { patientsFile } = await import("./patients-export");
      const scope = safeFileName(business?.name ?? "todos", "negocio");
      saveFile(await patientsFile(shown, summary), `pacientes-e-ingresos-${scope}-${sinceStart ? "desde-el-inicio" : requested}-${today}.xlsx`);
    } catch {
      toast.error("No se pudo preparar el Excel. Inténtalo otra vez.");
    } finally {
      setSaving(false);
    }
  };

  if (shown.every((item) => item.figures === null)) {
    return <EmptyState icon={ChartNoAxesCombined} title="Ese mes no tiene cifras de pacientes" description="Es de antes de la primera cita. Elige otro mes o «Todo»." />;
  }
  return (
    <div data-still={entering ? undefined : ""}>
      <div className={STAGE}>
        <PulsePanel data={patients.data} selected={business?.id ?? null} onSelect={onSelect} summary={summary} />
        {summary.otherCurrency > 0 && (
          <p className="mt-4 text-xs text-muted-foreground">
            Los ingresos suman sólo los negocios en {summary.currency}: {plural(summary.otherCurrency, "negocio usa", "negocios usan")} otra moneda.
          </p>
        )}
        <div className="mt-8 space-y-8">
          <div className={TWO}>
            <RevenueChart {...charts} />
            <AverageChart {...charts} average={summary.average} />
          </div>
          <div className={TWO}>
            <VisitorsChart {...charts} />
            <VisitsCard visits={summary.visits} />
          </div>
          <div className={TWO}>
            <ServicesCard services={summary.services} currency={summary.currency} />
            <FunnelCard steps={funnelSteps(summary, sinceStart)} />
          </div>
          <DemandHeatmap heatmap={demandMap(summary.demand)} />
          <Card>
            <CardHeader className="sm:grid-cols-[1fr_auto]">
              <div>
                <CardTitle>Cada negocio</CardTitle>
                <CardDescription>De más a menos ganado. «Ganado» es lo de sus citas atendidas, no lo que te pagan a ti. Toca uno para ver sólo lo suyo.</CardDescription>
              </div>
              <Button variant="outline" onClick={download} disabled={saving} className="max-sm:mt-2 max-sm:w-full">
                {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
                Descargar Excel
              </Button>
            </CardHeader>
            <CardContent className="px-0">
              <PatientsTable businesses={businesses} selected={business?.id ?? null} onSelect={onSelect} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
