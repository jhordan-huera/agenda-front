import { CalendarRange, ChartNoAxesCombined, HeartPulse, Shapes, Sparkles, Table2 } from "@/components/icons";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { computedLabel } from "@/features/admin/analytics/analytics-format";
import { isMonth, monthLabel, periodFromParams, periodLabel, periodParams } from "@/features/admin/analytics/analytics-period";
import { MonthsTab, MonthsTabSkeleton } from "@/features/admin/analytics/charts/months-tab";
import { CompareTab } from "@/features/admin/analytics/compare-tab";
import { HealthTab } from "@/features/admin/analytics/health-tab";
import { TypesTab } from "@/features/admin/analytics/types-tab";
import { UsageTab } from "@/features/admin/analytics/usage-tab";
import { useAdminAnalytics, useAdminAnalyticsMonths } from "@/hooks/queries/use-admin";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { getZonedNow } from "@/lib/time";
import type { AnalyticsMonth, AnalyticsPeriod, AnalyticsPeriodDays } from "@/types";

/**
 * Pestañas de la analítica (spec 016; «Mes a mes», spec 057). Van en la dirección (`?pestana=`, y el periodo en
 * `?dias=` o `?mes=`) para recargar o volver sin perderlas.
 */
const TABS = [
  { value: "comparar", label: "Comparar", short: "Comparar", icon: Table2 },
  { value: "meses", label: "Mes a mes", short: "Meses", icon: CalendarRange },
  { value: "tipos", label: "Por tipo de negocio", short: "Por tipo", icon: Shapes },
  { value: "salud", label: "Salud y ventas", short: "Salud", icon: HeartPulse },
  { value: "uso", label: "Uso y valor", short: "Uso", icon: Sparkles },
] as const;
type Tab = (typeof TABS)[number]["value"];
const isTab = (value: string | null): value is Tab => TABS.some((tab) => tab.value === value);
const PERIODS: AnalyticsPeriodDays[] = [30, 90];
const DEFAULT_PERIOD: AnalyticsPeriod = { days: 30 };
const HEALTH_NOTICE = "La salud y las oportunidades de venta son de hoy, no de un mes: se muestran las de los últimos 30 días.";

/**
 * Analítica del super admin (spec 016): compara los negocios, los sitúa frente a su tipo, dice a quién
 * llamar y a quién ofrecerle un plan mejor, y qué valor les da Agenda360. Las cifras las prepara el cron
 * una vez al día (la «foto»): la página sólo la lee, así que se carga como cualquier otra de /admin.
 * Desde la spec 057 también por mes (el selector «Mes») y los últimos 12 meses en «Mes a mes».
 * Sin datos de pacientes: sólo cifras por negocio y el contacto de cada propietario.
 */
export default function AdminAnalyticsPage() {
  const [params, setParams] = useSearchParams();
  // La pestaña y el periodo cambian al momento; la dirección los acompaña (sin llenar el historial).
  const [tab, setTab] = useState<Tab>(() => {
    const requested = params.get("pestana");
    return isTab(requested) ? requested : "comparar";
  });
  const [period, setPeriod] = useState<AnalyticsPeriod>(() => periodFromParams(params));

  const changeTab = (value: string) => {
    if (!isTab(value)) return;
    setTab(value);
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("pestana", value);
        return next;
      },
      { replace: true },
    );
  };
  const changePeriod = (next: AnalyticsPeriod) => {
    setPeriod(next);
    setParams((current) => periodParams(current, next), { replace: true });
  };
  const changeDays = (value: string) => changePeriod({ days: value === "90" ? 90 : 30 });
  const changeMonth = (value: string) => {
    if (isMonth(value)) changePeriod({ month: value });
  };
  const selectMonth = (value: AnalyticsMonth) => changePeriod({ month: value });

  const months = useAdminAnalyticsMonths();
  const available = months.data?.available;
  const currentMonth = months.data?.series.find((point) => point.partial)?.month ?? null;
  // Sin los meses (falla `/months`, p. ej. con el backend de antes) no hay selector ni «Mes a mes»: lo demás sigue.
  const withMonths = !months.isError;

  // Un `?mes=` que no está preparado, o los meses que no llegan: se ve 30 días y la dirección lo dice.
  const requested = "month" in period ? period.month : null;
  const unknownMonth = requested !== null && (months.isError || (available !== undefined && !available.includes(requested)));
  const shown = unknownMonth ? DEFAULT_PERIOD : period;
  const month = "month" in shown ? shown.month : null;
  useEffect(() => {
    if (unknownMonth) setParams((current) => periodParams(current, DEFAULT_PERIOD), { replace: true });
  }, [unknownMonth, setParams]);
  const activeTab: Tab = tab === "meses" && !withMonths ? "comparar" : tab;

  // Con un mes, espera a saber si está preparado (al recargar con `?mes=`; al elegirlo, ya se sabe).
  const analytics = useAdminAnalytics(shown, { enabled: month === null || available !== undefined });
  // Con un mes, «Salud y ventas» muestra la de hoy (los últimos 30 días): la salud no es de un mes (RF-005).
  const health = useAdminAnalytics(DEFAULT_PERIOD, { enabled: month !== null });
  const snapshot = analytics.data;
  const today = getZonedNow(DEFAULT_TIMEZONE).date;
  const tabs = TABS.filter((item) => item.value !== "meses" || withMonths);

  return (
    <div className="space-y-6">
      <PageTitle title="Analítica" />
      <PageHeader
        title="Analítica"
        description={
          snapshot ? (
            <>
              {periodLabel(snapshot)}
              <span className="block text-xs">
                {computedLabel(snapshot.computedAt, today)}. Se preparan una vez al día: lo que pase después sale en la próxima.
              </span>
            </>
          ) : (
            "Cómo le va a cada negocio, frente a los demás y frente a su tipo."
          )
        }
        actions={
          <>
            {/* Con un mes elegido, ninguna de las dos queda marcada. */}
            <Tabs value={"days" in shown ? String(shown.days) : ""} onValueChange={changeDays}>
              <TabsList aria-label="Periodo">
                {PERIODS.map((days) => (
                  <TabsTrigger key={days} value={String(days)} className="px-3">
                    {days} días
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            {withMonths && (
              <Select value={month ?? ""} onValueChange={changeMonth} disabled={!available?.length}>
                <SelectTrigger aria-label="Mes" className="w-full bg-background sm:w-56">
                  <SelectValue placeholder="Mes" />
                </SelectTrigger>
                <SelectContent position="popper" align="end">
                  {available?.map((option) => (
                    <SelectItem key={option} value={option}>
                      {monthLabel(option)}
                      {option === currentMonth ? ", hasta hoy" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </>
        }
      />

      {analytics.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-11 w-full max-w-xl" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      ) : analytics.isError ? (
        <ErrorState onRetry={() => analytics.refetch()} />
      ) : !snapshot ? (
        <EmptyState
          icon={ChartNoAxesCombined}
          title="Las cifras se preparan cada mañana"
          description="Agenda360 prepara la analítica una vez al día, después de las 06:00. Vuelve en unos minutos."
        />
      ) : (
        <Tabs value={activeTab} onValueChange={changeTab} className="gap-5">
          <div className="overflow-x-auto border-b">
            <TabsList
              variant="line"
              aria-label="Secciones de la analítica"
              className="w-full justify-between gap-2 p-0 group-data-horizontal/tabs:h-11 sm:w-fit sm:justify-start sm:gap-4"
            >
              {tabs.map(({ value, label, short, icon: Icon }) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  aria-label={label}
                  className="flex-none px-1 text-[0.9375rem] after:bg-primary group-data-horizontal/tabs:after:bottom-0 data-active:text-ink"
                >
                  <Icon aria-hidden className="hidden sm:block" />
                  <span className="sm:hidden">{short}</span>
                  <span className="hidden sm:inline">{label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {/* Montadas siempre: los filtros y el orden de la tabla no se pierden al cambiar de pestaña. */}
          <TabsContent value="comparar" forceMount className="data-[state=inactive]:hidden">
            <CompareTab snapshot={snapshot} today={today} />
          </TabsContent>
          {withMonths && (
            <TabsContent value="meses" forceMount className="data-[state=inactive]:hidden">
              {months.data ? <MonthsTab series={months.data.series} selected={month} onSelect={selectMonth} /> : <MonthsTabSkeleton />}
            </TabsContent>
          )}
          <TabsContent value="tipos" forceMount className="data-[state=inactive]:hidden">
            <TypesTab snapshot={snapshot} />
          </TabsContent>
          <TabsContent value="salud" forceMount className="data-[state=inactive]:hidden">
            {!month ? (
              <HealthTab snapshot={snapshot} />
            ) : health.data ? (
              <HealthTab snapshot={health.data} notice={HEALTH_NOTICE} />
            ) : health.isError ? (
              <ErrorState onRetry={() => health.refetch()} />
            ) : health.isPending ? (
              <Skeleton className="h-96 rounded-xl" />
            ) : (
              <EmptyState
                icon={HeartPulse}
                title="La salud se prepara cada mañana"
                description="La de los últimos 30 días todavía no está lista. Vuelve en unos minutos."
              />
            )}
          </TabsContent>
          <TabsContent value="uso" forceMount className="data-[state=inactive]:hidden">
            <UsageTab snapshot={snapshot} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
