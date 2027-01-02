import { Activity, ChartNoAxesCombined, HeartPulse, Info, Table2 } from "@/components/icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageTitle } from "@/components/shared/page-title";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { computedLabel } from "@/features/admin/analytics/analytics-format";
import { AnalyticsKpis, AnalyticsKpisSkeleton } from "@/features/admin/analytics/analytics-kpis";
import { ENTERING_MS, PanelEnteringContext } from "@/features/admin/analytics/analytics-motion";
import { isMonth, monthLabel, periodFromParams, periodLabel, periodParams } from "@/features/admin/analytics/analytics-period";
import { DaysHero } from "@/features/admin/analytics/charts/days-hero";
import { OutcomesPanel } from "@/features/admin/analytics/charts/outcomes-panel";
import { MonthsTab, MonthsTabSkeleton } from "@/features/admin/analytics/charts/months-tab";
import type { Direction, MetricKey } from "@/features/admin/analytics/compare-metrics";
import { CompareTab, type SortRequest } from "@/features/admin/analytics/compare-tab";
import { HealthTab } from "@/features/admin/analytics/health-tab";
import { PatientsTab } from "@/features/admin/analytics/patients/patients-tab";
import { TypesTab } from "@/features/admin/analytics/types-tab";
import { UsageTab } from "@/features/admin/analytics/usage-tab";
import { useAdminAnalytics, useAdminAnalyticsMonths, useAdminAnalyticsPatients } from "@/hooks/queries/use-admin";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { getZonedNow } from "@/lib/time";
import type { AnalyticsMonth, AnalyticsPeriod, AnalyticsPeriodDays, ISODate } from "@/types";

/**
 * Pestañas de la analítica (spec 016; «Mes a mes», spec 057). Van en la dirección (`?pestana=`, y el periodo en
 * `?dias=` o `?mes=`) para recargar o volver sin perderlas.
 */
const TABS = [
  { value: "pacientes", label: "Resumen", group: "resumen" },
  { value: "comparar", label: "Comparar", group: "negocios" },
  { value: "meses", label: "Mes a mes", group: "negocios" },
  { value: "tipos", label: "Por tipo", group: "negocios" },
  { value: "salud", label: "Salud y ventas", group: "salud" },
  { value: "uso", label: "Uso y valor", group: "salud" },
] as const;
/** Las tres secciones (spec 085); dentro de «Negocios» y de «Salud y uso», sus vistas. */
const GROUPS = [
  { value: "resumen", label: "Resumen", icon: Activity },
  { value: "negocios", label: "Negocios", icon: Table2 },
  { value: "salud", label: "Salud y uso", icon: HeartPulse },
] as const;
type Group = (typeof GROUPS)[number]["value"];
const ALL_BUSINESSES = "todos";
type Tab = (typeof TABS)[number]["value"];
const isTab = (value: string | null): value is Tab => TABS.some((tab) => tab.value === value);
const PERIODS: AnalyticsPeriodDays[] = [30, 90];
const DEFAULT_PERIOD: AnalyticsPeriod = { days: 30 };
const HEALTH_NOTICE = "La salud y las oportunidades de venta son de hoy, no de un mes: se muestran las de los últimos 30 días.";
/** Cada panel: montado siempre (no pierde los filtros) y, al abrirse, con `data-entering` para su animación. */
const PANEL = "analytics-panel data-[state=inactive]:hidden";

/** «Datos de hoy a las 07:20», con la explicación de cuándo se preparan al tocarlo. */
function ComputedChip({ computedAt, today }: { computedAt: string; today: ISODate }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex h-6 items-center gap-1.5 rounded-full bg-card px-2.5 text-xs text-foreground ring-1 ring-foreground/10 transition-colors outline-none hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span aria-hidden className="size-1.5 rounded-full bg-primary" />
          {computedLabel(computedAt, today)}
          <Info className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="sr-only">. Cuándo se preparan las cifras</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 text-sm">
        Agenda360 prepara la analítica una vez al día, después de las 06:00. Lo que pase después sale en la próxima.
      </PopoverContent>
    </Popover>
  );
}

/**
 * Analítica del super admin (spec 016; por mes, spec 057; en tres secciones, spec 085). «Resumen» es el Pulso: los pacientes y lo ganado, de
 * todos los negocios o de uno, desde el inicio o en un periodo. «Negocios» lleva las cifras clave de la plataforma y sus comparaciones, y
 * «Salud y uso», a quién llamar y qué funciones usan. Las cifras las prepara el cron una vez al día (la «foto»): la página sólo la lee. Sin
 * datos de pacientes: sólo cifras por negocio y el contacto de cada propietario.
 */
export default function AdminAnalyticsPage() {
  const [params, setParams] = useSearchParams();
  // La pestaña y el periodo cambian al momento; la dirección los acompaña (sin llenar el historial).
  const [tab, setTab] = useState<Tab>(() => {
    const requested = params.get("pestana");
    return isTab(requested) ? requested : "pacientes";
  });
  const [period, setPeriod] = useState<AnalyticsPeriod>(() => periodFromParams(params));
  // «Todo» es sólo del Resumen: las demás secciones comparan periodos y van con 30 días, 90 o un mes.
  const [sinceStart, setSinceStart] = useState(() => !params.has("dias") && !params.has("mes"));
  const [business, setBusiness] = useState<string | null>(null);
  // La pestaña que acaba de abrirse (spec 066, historia 6): su panel lleva `data-entering` durante ENTERING_MS.
  const [entering, setEntering] = useState<Tab | null>(null);
  const enteringTimer = useRef<number | undefined>(undefined);
  // «Sin cerrar» y «Negocios sanos», arriba, piden a «Comparar» un orden; `id` cambia en cada toque.
  const [sortRequest, setSortRequest] = useState<SortRequest | null>(null);

  const enter = useCallback((value: Tab) => {
    setEntering(value);
    window.clearTimeout(enteringTimer.current);
    enteringTimer.current = window.setTimeout(() => setEntering(null), ENTERING_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(enteringTimer.current), []);

  const showTab = (value: Tab) => {
    setTab(value);
    enter(value);
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("pestana", value);
        return next;
      },
      { replace: true },
    );
  };
  const changeTab = (value: string) => {
    if (isTab(value)) showTab(value);
  };
  const changePeriod = (next: AnalyticsPeriod) => {
    setPeriod(next);
    setSinceStart(false);
    setParams((current) => periodParams(current, next), { replace: true });
  };
  const changeDays = (value: string) => {
    if (value !== "todo") return changePeriod({ days: value === "90" ? 90 : 30 });
    setSinceStart(true);
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("dias");
        next.delete("mes");
        return next;
      },
      { replace: true },
    );
  };
  const changeMonth = (value: string) => {
    if (isMonth(value)) changePeriod({ month: value });
  };
  const selectMonth = (value: AnalyticsMonth) => changePeriod({ month: value });
  const tabsTop = useRef<HTMLDivElement>(null);
  /** «Sin cerrar» y «Negocios sanos», arriba,: «Comparar» ordenada por esa cifra y, si queda lejos (en el celular), a la vista. */
  const pickFromKpis = (metric: MetricKey, direction: Direction) => {
    setSortRequest({ metric, direction, id: Date.now() });
    if (tab !== "comparar") showTab("comparar");
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("pestana", "comparar");
        next.set("cifra", metric);
        return next;
      },
      { replace: true },
    );
    const top = tabsTop.current;
    if (top && top.getBoundingClientRect().top > window.innerHeight * 0.6) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      top.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    }
  };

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
  const activeTab: Tab = tab === "meses" && !withMonths ? "pacientes" : tab;

  // Con un mes, espera a saber si está preparado (al recargar con `?mes=`; al elegirlo, ya se sabe).
  const analytics = useAdminAnalytics(shown, { enabled: month === null || available !== undefined });
  // Con un mes, «Salud y ventas» muestra la de hoy (los últimos 30 días): la salud no es de un mes (RF-005).
  const health = useAdminAnalytics(DEFAULT_PERIOD, { enabled: month !== null });
  const snapshot = analytics.data;
  const today = getZonedNow(DEFAULT_TIMEZONE).date;
  const group: Group = TABS.find((item) => item.value === activeTab)!.group;
  const views = TABS.filter((item) => item.group === group && (item.value !== "meses" || withMonths));
  // Cada sección se abre en la última vista que se miró de ella.
  const lastView = useRef<Partial<Record<Group, Tab>>>({});
  useEffect(() => {
    lastView.current[group] = activeTab;
  }, [group, activeTab]);
  const changeGroup = (value: string) => {
    const next = lastView.current[value as Group] ?? TABS.find((item) => item.group === value)?.value;
    if (next) showTab(next);
  };

  const summary = group === "resumen";
  const everything = summary && sinceStart;
  // La misma consulta que la del Resumen: sólo para los nombres del selector.
  const names = useAdminAnalyticsPatients("all").data?.businesses ?? [];

  // Al llegar la primera foto, la pestaña abierta también entra con su animación.
  const ready = Boolean(snapshot);
  const openTab = useRef(activeTab);
  useEffect(() => {
    openTab.current = activeTab;
  });
  useEffect(() => {
    if (ready) enter(openTab.current);
  }, [ready, enter]);

  const panel = (value: Tab) => ({
    value,
    forceMount: true as const,
    className: PANEL,
    "data-entering": entering === value ? "" : undefined,
  });

  return (
    <div className="@container space-y-3 sm:space-y-4">
      <PageTitle title="Analítica" />
      {/* El encabezado (spec 066): el título con cuándo se prepararon las cifras, el periodo en una línea y, a la
          derecha, «30 días», «90 días» y el mes, sin partirse. */}
      <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="text-3xl font-extrabold tracking-[-0.02em]">Analítica</h1>
            {snapshot && <ComputedChip computedAt={snapshot.computedAt} today={today} />}
          </div>
          <p className="text-muted-foreground">
            {everything ? "Desde el inicio, hasta ayer" : snapshot ? periodLabel(snapshot) : "Cómo le va a cada negocio, frente a los demás y frente a su tipo."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {summary && names.length > 1 && (
            <Select value={business ?? ALL_BUSINESSES} onValueChange={(value) => setBusiness(value === ALL_BUSINESSES ? null : value)}>
              <SelectTrigger aria-label="Negocio" className="w-full min-w-0 bg-background sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end" className="max-w-[calc(100vw-2rem)]">
                <SelectItem value={ALL_BUSINESSES}>Todos los negocios</SelectItem>
                {names.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {/* Con un mes elegido, ninguna queda marcada. */}
          <Tabs value={everything ? "todo" : "days" in shown ? String(shown.days) : ""} onValueChange={changeDays} className="max-sm:w-full">
            <TabsList aria-label="Periodo" className="max-sm:w-full">
              {summary && (
                <TabsTrigger value="todo" aria-label="Desde el inicio" className="px-3">
                  Todo
                </TabsTrigger>
              )}
              {PERIODS.map((days) => (
                <TabsTrigger key={days} value={String(days)} className="px-3">
                  {days} días
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {withMonths && (
            <Select value={everything ? "" : (month ?? "")} onValueChange={changeMonth} disabled={!available?.length}>
              <SelectTrigger aria-label="Mes" className="w-full bg-background sm:w-44">
                <SelectValue placeholder="Un mes" />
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
        </div>
      </div>

      {analytics.isPending ? (
        <div className="space-y-3 sm:space-y-4">
          <AnalyticsKpisSkeleton />
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-11 w-full" />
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
        <>
          <Tabs value={group} onValueChange={changeGroup}>
            <div className="border-b">
              <TabsList variant="line" aria-label="Secciones de la analítica" className="w-full justify-start gap-4 p-0 group-data-horizontal/tabs:h-11 max-[340px]:gap-2 sm:gap-7">
                {GROUPS.map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value} className="flex-none px-0.5 text-[0.9375rem] max-[340px]:text-xs after:bg-primary group-data-horizontal/tabs:after:bottom-0 data-active:text-ink">
                    <Icon aria-hidden className="hidden sm:block" />
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          </Tabs>
          {group === "negocios" && (
            <>
              <AnalyticsKpis snapshot={snapshot} onPick={pickFromKpis} />
              <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[1.75fr_1fr]">
                <DaysHero snapshot={snapshot} />
                <OutcomesPanel snapshot={snapshot} onUnclosed={() => pickFromKpis("sin-cerrar", "desc")} />
              </div>
            </>
          )}
          <Tabs ref={tabsTop} value={activeTab} onValueChange={changeTab} className="scroll-mt-20 gap-5 lg:scroll-mt-6">
            {!summary && (
              <TabsList aria-label={GROUPS.find((item) => item.value === group)!.label} className="max-sm:w-full">
                {views.map(({ value, label }) => (
                  <TabsTrigger key={value} value={value} className="px-3 max-[340px]:px-1 max-[340px]:text-xs">
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            )}
            <TabsContent {...panel("pacientes")}>
              <PanelEnteringContext value={entering === "pacientes"}>
                <PatientsTab period={sinceStart ? null : shown} today={today} selected={business} onSelect={setBusiness} />
              </PanelEnteringContext>
            </TabsContent>
            <TabsContent {...panel("comparar")}>
              <PanelEnteringContext value={entering === "comparar"}>
                <CompareTab snapshot={snapshot} today={today} sortRequest={sortRequest} />
              </PanelEnteringContext>
            </TabsContent>
            {withMonths && (
              <TabsContent {...panel("meses")}>
                <PanelEnteringContext value={entering === "meses"}>
                  {months.data ? <MonthsTab series={months.data.series} selected={month} onSelect={selectMonth} /> : <MonthsTabSkeleton />}
                </PanelEnteringContext>
              </TabsContent>
            )}
            <TabsContent {...panel("tipos")}>
              <PanelEnteringContext value={entering === "tipos"}>
                <TypesTab snapshot={snapshot} />
              </PanelEnteringContext>
            </TabsContent>
            <TabsContent {...panel("salud")}>
              <PanelEnteringContext value={entering === "salud"}>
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
              </PanelEnteringContext>
            </TabsContent>
            <TabsContent {...panel("uso")}>
              <PanelEnteringContext value={entering === "uso"}>
                <UsageTab snapshot={snapshot} />
              </PanelEnteringContext>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
