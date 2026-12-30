import { BarChart3, Printer } from "@/components/icons";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { RequirePermission } from "@/components/layout/require-permission";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MetricStrip } from "@/features/dashboard/metric-strip";
import { AppointmentsVolumeChart } from "@/features/reports/appointments-volume-chart";
import { BookingChannelsCard } from "@/features/reports/booking-channels-card";
import { DemandHeatmap } from "@/features/reports/demand-heatmap";
import { LapsedClientsCard } from "@/features/reports/lapsed-clients-card";
import { PeriodPicker } from "@/features/reports/period-picker";
import { RankedBars } from "@/features/reports/ranked-bars";
import { buildReport } from "@/features/reports/report-data";
import { getLapsedClients, type ClientVisits, type LapsedThreshold } from "@/features/reports/report-insights";
import { compareValues, getReportFetchRange, resolvePeriod, type ReportPeriodChoice } from "@/features/reports/report-period";
import { ReportPrintDocument } from "@/features/reports/report-print-document";
import { share, type ProfessionalReport } from "@/features/reports/report-stats";
import { TopClientsCards } from "@/features/reports/top-clients-cards";
import { Trend } from "@/features/reports/trend";
import { ALL_AGENDAS, ProfessionalDot, ProfessionalSelect } from "@/features/professionals/professional-select";
import { useAgendas } from "@/features/professionals/use-agendas";
import { PatientFeedbackCard } from "@/features/reports/patient-feedback-card";
import { useCurrentBusiness } from "@/hooks/queries/use-account";
import { useAppointments, useClientActivity } from "@/hooks/queries/use-appointments";
import { useClients } from "@/hooks/queries/use-clients";
import { useLookups } from "@/hooks/queries/use-lookups";
import { useBlockedTimes, useSchedules } from "@/hooks/queries/use-schedule";
import { useBusinessNow } from "@/hooks/use-business-now";
import { APPOINTMENT_STATUS_CONFIG } from "@/lib/constants/appointment-status";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Professional } from "@/types";

const percent = (value: number) => `${Math.round(value * 100)} %`;

/** Las pestañas (spec 082), con su nombre en `?ver=`. */
const VIEWS = [
  { value: "resumen", label: "Resumen" },
  { value: "demanda", label: "Demanda" },
  { value: "pacientes", label: "Pacientes" },
  { value: "equipo", label: "Equipo" },
] as const;

export default function ReportsPage() {
  return (
    <RequirePermission permission="reports.view">
      <ReportsPageContent />
    </RequirePermission>
  );
}

function ReportsPageContent() {
  const { data: business } = useCurrentBusiness();
  const [params, setParams] = useSearchParams();
  const now = useBusinessNow(business?.timezone);
  const [choice, setChoice] = useState<ReportPeriodChoice>({ kind: "days", days: 30 });
  const period = useMemo(() => resolvePeriod(choice, now.date), [choice, now.date]);
  // Con varias agendas: los reportes de un profesional o de todos (con la tabla por profesional).
  const agendas = useAgendas();
  const [agendaChoice, setAgendaChoice] = useState(ALL_AGENDAS);
  const agenda = agendas.multiple && agendas.all.some((p) => p.id === agendaChoice) ? agendaChoice : ALL_AGENDAS;
  // Una sola consulta: el periodo, el de comparación y la semana y el mes en curso.
  const appointmentsQuery = useAppointments(getReportFetchRange(period, now.date), { keepPrevious: true });
  const activityQuery = useClientActivity();
  const clientsQuery = useClients();
  const { data: schedules = [] } = useSchedules();
  const { data: blockedTimes = [] } = useBlockedTimes();
  const { servicesById, isPending: lookupsPending } = useLookups();
  const currency = business?.currency;

  const report = useMemo(() => {
    const everyone = appointmentsQuery.data ?? [];
    const inRange = (a: (typeof everyone)[number]) => a.date >= period.range.from && a.date <= period.range.to;
    // Agendas de la ocupación: la elegida, la propia (rol Profesional) o las activas y las que tuvieron citas.
    const agendaIds =
      agenda !== ALL_AGENDAS
        ? [agenda]
        : agendas.scoped && agendas.ownProfessionalId
          ? [agendas.ownProfessionalId]
          : agendas.all.filter((p) => p.isActive || everyone.some((a) => a.professionalId === p.id && inRange(a))).map((p) => p.id);
    return buildReport({
      appointments: agenda === ALL_AGENDAS ? everyone : everyone.filter((a) => a.professionalId === agenda),
      firstVisits: new Map((activityQuery.data ?? []).map((row) => [row.clientId, row.firstVisit])),
      period,
      today: now.date,
      servicesById,
      agendaIds,
      schedules,
      blockedTimes,
    });
  }, [appointmentsQuery.data, activityQuery.data, servicesById, now.date, period, agenda, agendas.all, agendas.scoped, agendas.ownProfessionalId, schedules, blockedTimes]);

  // "No volvieron" mira todo el historial de cada paciente (lo resume la API).
  const visits = useMemo<ClientVisits[]>(
    () =>
      (activityQuery.data ?? []).map((row) => ({
        clientId: row.clientId,
        visits: row.totalAppointments,
        firstVisit: row.firstVisit,
        lastVisit: row.lastAppointment?.date ?? null,
        hasUpcoming: row.nextAppointment !== null,
      })),
    [activityQuery.data],
  );
  const clientsById = useMemo(() => new Map((clientsQuery.data ?? []).map((client) => [client.id, client])), [clientsQuery.data]);
  // El umbral de "no volvieron" vive aquí: la pantalla y el documento impreso muestran la misma lista.
  const [lapsedThreshold, setLapsedThreshold] = useState<LapsedThreshold>(60);
  const lapsed = useMemo(() => {
    const activeIds = new Set((clientsQuery.data ?? []).filter((client) => client.isActive).map((client) => client.id));
    return getLapsedClients(visits, activeIds, now.date, lapsedThreshold);
  }, [visits, clientsQuery.data, now.date, lapsedThreshold]);

  const { summary, previousSummary } = report;
  // Al cambiar de periodo se mantienen las citas del anterior mientras llegan las nuevas: sus cifras
  // no son las del periodo elegido, así que se muestra cargando.
  const loading =
    appointmentsQuery.isPending || appointmentsQuery.isPlaceholderData || activityQuery.isPending || clientsQuery.isPending || lookupsPending;
  /** El cambio de una cifra frente al periodo anterior (sin datos del anterior: "Sin datos para comparar"). */
  const trend = (current: number | null, previous: number | null, better: "up" | "down", kind: "relative" | "points" = "relative") => (
    <Trend
      comparison={report.hasPrevious && current !== null && previous !== null ? compareValues(current, previous, better, kind) : null}
      previousLabel={period.previousLabel}
    />
  );
  // «Equipo» compara las agendas: sólo con varias y sin haber elegido una.
  const byProfessional = agendas.multiple && agenda === ALL_AGENDAS;
  const views = VIEWS.filter(({ value }) => value !== "equipo" || byProfessional);
  const requested = params.get("ver");
  const view = views.find(({ value }) => value === requested)?.value ?? "resumen";
  const showView = (next: string) => setParams(next === "resumen" ? {} : { ver: next }, { replace: true });
  /** En lugar de las gráficas de una pestaña: mientras cargan o si el periodo no tiene citas. */
  const empty = loading ? (
    <Skeleton className="h-80 rounded-xl" />
  ) : summary.total === 0 ? (
    <EmptyState
      icon={BarChart3}
      title="Aún no hay datos en este periodo"
      description="Cuando registres citas, aquí verás su evolución, de dónde llegan, cuándo te las piden y tus pacientes más fieles."
    />
  ) : null;
  const professionalLabel = !agendas.multiple ? null : agenda === ALL_AGENDAS ? "Todos los profesionales" : (agendas.byId(agenda)?.displayName ?? null);

  return (
    <div className="space-y-6">
      <PageTitle title="Reportes" />
      {/* En papel o PDF sale un documento hecho para la hoja (report-print-document.tsx), no esta pantalla. */}
      {business && !loading && (
        <ReportPrintDocument
          business={business}
          period={period}
          professionalLabel={professionalLabel}
          report={report}
          professionalsById={agendas.multiple && agenda === ALL_AGENDAS ? new Map(agendas.all.map((p) => [p.id, p])) : null}
          lapsed={lapsed}
          lapsedThreshold={lapsedThreshold}
          clientsById={clientsById}
          today={now.date}
        />
      )}
      <div className="print:hidden">
        <PageHeader
          title="Reportes"
          description={`${period.label} · comparado con ${period.previousLabel}`}
          actions={
            <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:items-end">
              <div className="flex flex-wrap gap-2 sm:justify-end">
                {agendas.multiple && (
                  <ProfessionalSelect
                    aria-label="Profesional"
                    className="w-full sm:w-64"
                    professionals={agendas.all}
                    value={agenda}
                    onValueChange={setAgendaChoice}
                    allLabel="Todos los profesionales"
                  />
                )}
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer /> Imprimir o PDF
                </Button>
              </div>
              <PeriodPicker value={choice} onChange={setChoice} today={now.date} />
            </div>
          }
        />
      </div>

      {appointmentsQuery.isError ? (
        <ErrorState onRetry={() => appointmentsQuery.refetch()} />
      ) : loading && !appointmentsQuery.isPlaceholderData ? (
        // Al abrir la página, las cifras salen todas juntas: si cada tarjeta creciera al llegar lo suyo, las de abajo
        // saltarían (Speed Insights, 2026-11-15). Al cambiar de periodo se siguen viendo las de antes, con «…».
        <ReportsSkeleton />
      ) : (
        <div className="print:hidden">
          {/* El periodo y el profesional valen para todas (spec 082). Lo que se imprime no cambia: sale todo. */}
          <Tabs value={view} onValueChange={showView} className="gap-5">
            <div className="overflow-x-auto border-b">
              <TabsList variant="line" aria-label="Partes de los reportes" className="w-full justify-between gap-1 p-0 group-data-horizontal/tabs:h-11 sm:w-fit sm:justify-start sm:gap-4">
                {views.map(({ value, label }) => (
                  <TabsTrigger
                    key={value}
                    value={value}
                    className="flex-none px-1 text-[0.8125rem] max-[300px]:text-[0.6875rem] sm:text-[0.9375rem] after:bg-primary group-data-horizontal/tabs:after:bottom-0 data-active:text-ink"
                  >
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <TabsContent value="resumen" className="space-y-6">
              {/* La cifra que el profesional busca primero: cuánto generó en el periodo. */}
              <section
                aria-labelledby="revenue-heading"
                className="grid grid-cols-1 gap-6 rounded-xl border bg-card p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-end"
              >
                <div>
                  <h2 id="revenue-heading" className="text-sm font-semibold text-muted-foreground">
                    Ingresos estimados del periodo
                  </h2>
                  {loading ? (
                    <Skeleton className="mt-2 h-12 w-48" />
                  ) : (
                    <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <p className="text-5xl leading-none font-extrabold tracking-[-0.03em] text-ink tabular-nums">
                        {formatCurrency(summary.estimatedRevenue, currency)}
                      </p>
                      {trend(summary.estimatedRevenue, previousSummary.estimatedRevenue, "up")}
                    </div>
                  )}
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                    <span>
                      Ingresos de citas atendidas:{" "}
                      <span className="font-semibold text-foreground tabular-nums">
                        {loading ? "…" : formatCurrency(summary.completedRevenue, currency)}
                      </span>
                    </span>
                    {!loading && trend(summary.completedRevenue, previousSummary.completedRevenue, "up")}
                  </p>
                  {/* Lo atendido que aún no se marca como pagado (spec 046): parte de los ingresos de arriba. */}
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                    <span>
                      Por cobrar:{" "}
                      <span className="font-semibold text-foreground tabular-nums">
                        {loading ? "…" : formatCurrency(summary.pendingRevenue, currency)}
                      </span>
                    </span>
                    {!loading && trend(summary.pendingRevenue, previousSummary.pendingRevenue, "down")}
                  </p>
                </div>
                <dl className="grid grid-cols-3 gap-4 lg:border-l lg:pl-6">
                  {[
                    { label: "Hoy", value: report.revenue.day },
                    { label: "Esta semana", value: report.revenue.week },
                    { label: "Este mes", value: report.revenue.month },
                  ].map((item) => (
                    <div key={item.label}>
                      <dt className="text-sm text-muted-foreground">{item.label}</dt>
                      <dd className="text-xl font-bold tabular-nums">
                        {loading ? <Skeleton className="h-7 w-16" /> : formatCurrency(item.value, currency)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <MetricStrip
                loading={loading}
                metrics={[
                  { label: "Citas del periodo", value: summary.total, trend: trend(summary.total, previousSummary.total, "up") },
                  {
                    label: "Completadas",
                    value: summary.byStatus.completed,
                    trend: trend(summary.byStatus.completed, previousSummary.byStatus.completed, "up"),
                    hint: `${percent(share(summary.byStatus.completed, summary.total))} del total`,
                  },
                  {
                    label: "Cancelaciones",
                    value: summary.byStatus.cancelled,
                    trend: trend(summary.byStatus.cancelled, previousSummary.byStatus.cancelled, "down"),
                    hint: `${percent(share(summary.byStatus.cancelled, summary.total))} del total`,
                  },
                  {
                    label: "No asistió",
                    value: summary.byStatus.no_show,
                    trend: trend(summary.byStatus.no_show, previousSummary.byStatus.no_show, "down"),
                    hint: summary.attendanceRate === null ? "Sin citas pasadas" : `Asistencia: ${percent(summary.attendanceRate)}`,
                  },
                  {
                    label: "Ocupación",
                    value: report.occupancy === null ? "—" : percent(report.occupancy),
                    trend: report.occupancy === null ? undefined : trend(report.occupancy, report.previousOccupancy, "up", "points"),
                    hint: report.occupancy === null ? "Configura tu horario para verla" : "De tus horas de trabajo",
                  },
                  {
                    label: "Por tu página",
                    value: report.channels.fromPage,
                    trend: trend(report.channels.fromPage, report.previousChannels.fromPage, "up"),
                    hint: `${percent(share(report.channels.fromPage, report.channels.total))} de las citas`,
                  },
                ]}
              />

              {empty ?? (
                <>
                  <AppointmentsVolumeChart data={report.volume} granularity={report.granularity} />
                  <Card>
                    <CardHeader>
                      <CardTitle>Distribución por estado</CardTitle>
                      <CardDescription>Proporción de citas del periodo según su estado.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <RankedBars
                        max={summary.total}
                        items={report.statuses.map(({ status, count, share: ratio }) => ({
                          key: status,
                          value: count,
                          label: (
                            <span className="flex items-center gap-2">
                              <span className={cn("size-2 rounded-full", APPOINTMENT_STATUS_CONFIG[status].dot)} aria-hidden />
                              {APPOINTMENT_STATUS_CONFIG[status].label}
                            </span>
                          ),
                          detail: `${count} · ${percent(ratio)}`,
                        }))}
                      />
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>

            <TabsContent value="demanda">
              {empty ?? (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <DemandHeatmap heatmap={report.heatmap} />
                  <div className="grid grid-cols-1 content-start gap-6">
                    <BookingChannelsCard
                      current={report.channels}
                      previous={report.hasPrevious ? report.previousChannels : null}
                      previousLabel={period.previousLabel}
                    />
                    <Card>
                      <CardHeader>
                        <CardTitle>Servicios más reservados</CardTitle>
                        <CardDescription>Citas no canceladas e ingresos estimados por servicio.</CardDescription>
                      </CardHeader>
                      <CardContent>
                        {report.topServices.length === 0 ? (
                          <p className="py-6 text-center text-sm text-muted-foreground">Sin reservas en este periodo.</p>
                        ) : (
                          <RankedBars
                            items={report.topServices.map((service) => ({
                              key: service.serviceId,
                              value: service.count,
                              label: <span className="font-medium">{service.name}</span>,
                              detail: `${service.count} citas · ${formatCurrency(service.revenue, currency)}`,
                            }))}
                          />
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="pacientes" className="space-y-6">
              {empty ?? (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle>Pacientes</CardTitle>
                      <CardDescription>Pacientes atendidos en el periodo: nuevos o que ya habían venido antes.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <RankedBars
                        max={Math.max(1, report.retention.newClients + report.retention.returningClients)}
                        items={[
                          {
                            key: "new",
                            value: report.retention.newClients,
                            label: <span className="font-medium">Pacientes nuevos</span>,
                            detail: (
                              <span className="inline-flex items-center gap-2">
                                {report.retention.newClients}
                                {trend(report.retention.newClients, report.previousRetention.newClients, "up")}
                              </span>
                            ),
                          },
                          {
                            key: "returning",
                            value: report.retention.returningClients,
                            label: <span className="font-medium">Pacientes recurrentes</span>,
                            detail: (
                              <span className="inline-flex items-center gap-2">
                                {report.retention.returningClients}
                                {trend(report.retention.returningClients, report.previousRetention.returningClients, "up")}
                              </span>
                            ),
                          },
                        ]}
                      />
                    </CardContent>
                  </Card>
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <TopClientsCards top={report.topClients} noShows={report.noShows} clientsById={clientsById} currency={currency} />
                  </div>
                  {/* La encuesta después de la cita (spec 048): con ella encendida o si ya hay respuestas en el periodo. */}
                  <PatientFeedbackCard
                    from={period.range.from}
                    to={period.range.to}
                    professionalId={agenda !== ALL_AGENDAS ? agenda : undefined}
                    hideWhenEmpty={!business?.notificationSettings.surveys}
                  />
                </>
              )}
              {!loading && business && (
                <LapsedClientsCard
                  lapsed={lapsed}
                  threshold={lapsedThreshold}
                  onThresholdChange={setLapsedThreshold}
                  clientsById={clientsById}
                  business={business}
                  today={now.date}
                />
              )}
            </TabsContent>

            {byProfessional && (
              <TabsContent value="equipo">
                {empty ?? (
                  <ProfessionalBreakdownCard
                    rows={report.byProfessional}
                    professionalsById={new Map(agendas.all.map((p) => [p.id, p]))}
                    currency={currency}
                  />
                )}
              </TabsContent>
            )}
          </Tabs>
        </div>
      )}
    </div>
  );
}

/** Control del equipo: cuánto atendió cada profesional, cuántos no vinieron y qué tan llena estuvo su agenda. */
function ProfessionalBreakdownCard({
  rows,
  professionalsById,
  currency,
}: {
  rows: ProfessionalReport[];
  professionalsById: Map<string, Professional>;
  currency?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Por profesional</CardTitle>
        <CardDescription>
          Citas del periodo de cada agenda. Ocupación: horas con citas sobre las horas de su horario (sin bloqueos).
        </CardDescription>
      </CardHeader>
      {/* En el móvil y la tablet, una tarjeta por profesional; la tabla (ocho columnas) desde xl: antes el menú no le deja sitio. */}
      <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:hidden">
        {rows.map(({ professionalId, summary, occupancy }) => {
          const professional = professionalsById.get(professionalId);
          const stats = [
            { label: "Citas", value: summary.total - summary.byStatus.cancelled },
            { label: "Atendidas", value: summary.byStatus.completed },
            { label: "No asistió", value: summary.byStatus.no_show },
            { label: "Canceladas", value: summary.byStatus.cancelled },
            { label: "Asistencia", value: summary.attendanceRate === null ? "—" : percent(summary.attendanceRate) },
            { label: "Ocupación", value: occupancy === null ? "—" : percent(occupancy) },
          ];
          return (
            <div key={professionalId} className="rounded-lg border p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  {professional && <ProfessionalDot color={professional.color} />}
                  <span className="truncate">{professional?.displayName ?? "Profesional"}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-xs text-muted-foreground">Ingresos</span>
                  <span className="font-semibold tabular-nums">{formatCurrency(summary.completedRevenue, currency)}</span>
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2 border-t pt-3">
                {stats.map((stat) => (
                  <div key={stat.label}>
                    <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                    <dd className="font-semibold tabular-nums">{stat.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}
      </CardContent>
      <CardContent className="hidden overflow-x-auto xl:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Profesional</TableHead>
              <TableHead className="text-right">Citas</TableHead>
              <TableHead className="text-right">Atendidas</TableHead>
              <TableHead className="text-right">No asistió</TableHead>
              <TableHead className="text-right">Canceladas</TableHead>
              <TableHead className="text-right">Asistencia</TableHead>
              <TableHead className="text-right">Ingresos</TableHead>
              <TableHead className="text-right">Ocupación</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ professionalId, summary, occupancy }) => {
              const professional = professionalsById.get(professionalId);
              return (
                <TableRow key={professionalId}>
                  <TableCell>
                    <span className="flex items-center gap-2 font-medium">
                      {professional && <ProfessionalDot color={professional.color} />}
                      {professional?.displayName ?? "Profesional"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{summary.total - summary.byStatus.cancelled}</TableCell>
                  <TableCell className="text-right tabular-nums">{summary.byStatus.completed}</TableCell>
                  <TableCell className="text-right tabular-nums">{summary.byStatus.no_show}</TableCell>
                  <TableCell className="text-right tabular-nums">{summary.byStatus.cancelled}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {summary.attendanceRate === null ? "—" : percent(summary.attendanceRate)}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatCurrency(summary.completedRevenue, currency)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{occupancy === null ? "—" : percent(occupancy)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

/** Reportes mientras llegan sus datos: la forma de la página, para que nada salte cuando aparece. */
function ReportsSkeleton() {
  return (
    <div className="space-y-6 print:hidden" aria-hidden>
      <Skeleton className="h-44 rounded-xl" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
