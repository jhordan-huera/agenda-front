import { CalendarOff, CalendarPlus, UserPlus } from "@/components/icons";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { appointmentClientIds, getAppointmentClientNames, getServiceName, getUpcomingAppointments } from "@/features/appointments/appointment-utils";
import { useAppointmentDialogs } from "@/features/appointments/use-appointment-dialogs";
import { usePermissions } from "@/features/auth/use-permissions";
import { ClientFormDialog } from "@/features/clients/client-form-dialog";
import { BookingLinkCard } from "@/features/dashboard/booking-link-card";
import { DashCard, DashCardHeader, KpiTile } from "@/features/dashboard/dash-card";
import { getDashboardMetrics, getGreeting } from "@/features/dashboard/dashboard-metrics";
import { dayBounds, freeHoursLeft } from "@/features/dashboard/day-plan";
import { DayRibbon } from "@/features/dashboard/day-ribbon";
import { NextUp } from "@/features/dashboard/next-up";
import { PendingBookings } from "@/features/dashboard/pending-bookings";
import { PlanLimitBanner } from "@/features/dashboard/plan-limit-banner";
import { TodayCard } from "@/features/dashboard/today-card";
import { TodayList } from "@/features/dashboard/today-list";
import { todayTodo } from "@/features/dashboard/today-todo";
import { WeekBars } from "@/features/dashboard/week-bars";
import { FirstStepsCard } from "@/features/first-steps/first-steps-card";
import { InstallAppCard } from "@/features/install/install-app";
import { ScanButton } from "@/features/loyalty/scan-dialog";
import { BlockedTimeFormDialog } from "@/features/schedule/blocked-time-form-dialog";
import { useAgendas } from "@/features/professionals/use-agendas";
import { useCurrentBusiness, useCurrentUser, usePlanUsage } from "@/hooks/queries/use-account";
import { useAppointments, usePendingPaymentsSummary, useUpdateAppointmentStatus } from "@/hooks/queries/use-appointments";
import { useFirstSteps } from "@/hooks/queries/use-first-steps";
import { useLookups } from "@/hooks/queries/use-lookups";
import { useBlockedTimes, useSchedules } from "@/hooks/queries/use-schedule";
import { useToCloseCount } from "@/hooks/queries/use-to-close";
import { useBusinessNow } from "@/hooks/use-business-now";
import { getErrorMessage } from "@/lib/data";
import { capitalize, formatCurrency, formatDate, plural } from "@/lib/format";
import { isMissingReceipt } from "@/lib/payment-reminders";
import { startOfWeekISO, timeToMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { Appointment } from "@/types";

const PENDING_LIMIT = 4;

type QuickDialog = "client" | "block" | null;

/**
 * Inicio. En un negocio nuevo, primero los «Primeros pasos». Después «Hoy» (spec 082): quién sigue y lo que pide atención. Debajo, el día
 * completo en una franja y lo que queda de hoy; a la derecha, las citas por confirmar y el enlace de reservas.
 */
export default function DashboardPage() {
  const { data: user } = useCurrentUser();
  const { data: business } = useCurrentBusiness();
  const now = useBusinessNow(business?.timezone);
  // Sólo lo que usa Inicio: desde el inicio del mes (o de la semana, si empezó el mes anterior)
  // en adelante. Nunca el historial completo.
  const monthStart = `${now.date.slice(0, 7)}-01`;
  const weekStart = startOfWeekISO(now.date);
  const appointmentsQuery = useAppointments({ from: weekStart < monthStart ? weekStart : monthStart });
  const schedulesQuery = useSchedules();
  const blockedQuery = useBlockedTimes();
  const { clients, clientsById, servicesById, isPending: lookupsPending } = useLookups();
  const updateStatus = useUpdateAppointmentStatus();
  const dialogs = useAppointmentDialogs();
  const [quickDialog, setQuickDialog] = useState<QuickDialog>(null);
  // Las que se están confirmando: se pueden confirmar varias a la vez (cada botón espera la suya).
  const [confirmingIds, setConfirmingIds] = useState<ReadonlySet<string>>(() => new Set());
  const { can } = usePermissions();
  const agendas = useAgendas();

  const appointments = useMemo(() => appointmentsQuery.data ?? [], [appointmentsQuery.data]);
  const metrics = useMemo(() => getDashboardMetrics(appointments, clients, now), [appointments, clients, now]);
  const schedules = schedulesQuery.data ?? [];
  const blockedTimes = blockedQuery.data ?? [];

  const today = appointments
    .filter((a) => a.date === now.date && a.status !== "cancelled")
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  // La cita en curso cuenta como "siguiente" hasta que termina.
  const current = today.find(
    (a) => timeToMinutes(a.startTime) <= now.minutes && timeToMinutes(a.endTime) > now.minutes && a.status !== "no_show",
  );
  const upcoming = getUpcomingAppointments(appointments, now);
  const next = current ?? upcoming[0] ?? null;
  const allPending = upcoming.filter((a) => a.status === "pending");
  const pending = allPending.slice(0, PENDING_LIMIT);
  const bounds = dayBounds(now.date, today, schedules);
  const freeHours = freeHoursLeft(now.date, today, schedules, blockedTimes, now.minutes);
  const remaining = today.filter((a) => timeToMinutes(a.endTime) > now.minutes).length;
  const loading = appointmentsQuery.isPending || lookupsPending || schedulesQuery.isPending || blockedQuery.isPending;
  // Las tarjetas salen todas juntas, con sus datos: si cada una apareciera al llegar lo suyo («Por cobrar», el aviso
  // del plan, la lista de hoy), las de abajo saltarían (Speed Insights, 2026-11-15). Hasta entonces, el esqueleto.
  const pendingPayments = usePendingPaymentsSummary();
  const usage = usePlanUsage();
  const settled = (query: { data: unknown; isError: boolean; fetchStatus: string }) =>
    query.data !== undefined || query.isError || query.fetchStatus === "idle";
  const firstSteps = useFirstSteps();
  const ready = !loading && settled(pendingPayments) && settled(usage) && settled(firstSteps);

  const clientName = (appointment: Appointment) => getAppointmentClientNames(clientsById, appointment, { fallback: "Cliente" });
  const serviceName = (id: string) => getServiceName(servicesById, id);

  const toClose = useToCloseCount();
  const todo = todayTodo({
    appointments,
    now,
    toCloseToday: toClose.hidden ? 0 : toClose.today,
    isMissingReceipt: (appointment) => isMissingReceipt(appointment, business, agendas.byId(appointment.professionalId), now),
    payments: pendingPayments.data,
    currency: business?.currency,
    clientName,
  });

  const confirm = async (appointment: Appointment) => {
    setConfirmingIds((current) => new Set(current).add(appointment.id));
    try {
      await updateStatus.mutateAsync({ id: appointment.id, status: "confirmed" });
      toast.success(`Cita de ${clientName(appointment)} confirmada`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setConfirmingIds((current) => {
        const next = new Set(current);
        next.delete(appointment.id);
        return next;
      });
    }
  };

  const summary = [
    user && `${getGreeting(now.minutes)}, ${user.firstName}.`,
    remaining
      ? `Te ${remaining === 1 ? "queda" : "quedan"} ${plural(remaining, "cita", "citas")} hoy y ${freeHours ? plural(freeHours, "hora libre", "horas libres") : "ninguna hora libre"}.`
      : "Hoy ya no te quedan citas.",
  ]
    .filter(Boolean)
    .join(" ");

  const todaySummary = today.length
    ? `${plural(today.length, "cita", "citas")}, ${plural(today.filter((a) => a.status === "completed").length, "atendida", "atendidas")}`
    : "Sin citas";

  const closeQuickDialog = (open: boolean) => !open && setQuickDialog(null);

  return (
    <div className="space-y-8">
      <PageTitle title="Inicio" />
      <PageHeader
        title={capitalize(formatDate(now.date, "EEEE d 'de' MMMM"))}
        // Con su ancho, los botones caben en una fila (con «Escanear», spec 052).
        description={<span className="block max-w-lg">{ready ? summary : "…"}</span>}
        actions={
          <>
            {can("schedule.manage") && (
              <Button variant="outline" size="lg" onClick={() => setQuickDialog("block")}>
                <CalendarOff /> Bloquear horario
              </Button>
            )}
            <Button variant="outline" size="lg" onClick={() => setQuickDialog("client")}>
              <UserPlus /> Nuevo cliente
            </Button>
            {/* El QR de la tarjeta del paciente (spec 052): marca su cita de hoy como atendida. */}
            {can("appointments.manage") && business?.loyaltyAllowed && <ScanButton compact />}
            {/* En el celular los botones no caben en una fila: la acción principal va primero. */}
            <Button size="lg" className="max-sm:order-first" onClick={() => dialogs.openCreate()}>
              <CalendarPlus /> Nueva cita
            </Button>
          </>
        }
      />

      <InstallAppCard className="lg:hidden" />

      {ready ? (
        <>
          <PlanLimitBanner />

          {business && <FirstStepsCard business={business} onCreateAppointment={() => dialogs.openCreate()} />}

          {appointmentsQuery.isError ? (
            <ErrorState onRetry={() => appointmentsQuery.refetch()} />
          ) : (
            <TodayCard summary={todaySummary} items={todo} onOpen={dialogs.openDetails}>
              <NextUp
                appointment={next}
                clients={next ? appointmentClientIds(next).flatMap((id) => clientsById.get(id) ?? []) : []}
                serviceName={next ? serviceName(next.serviceId) : ""}
                business={business ?? undefined}
                now={now}
                onOpen={dialogs.openDetails}
                onCreate={() => dialogs.openCreate()}
              />
            </TodayCard>
          )}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
            <div className="min-w-0 space-y-6">
              <DashCard aria-labelledby="day-heading">
                <DashCardHeader
                  id="day-heading"
                  title="Tu día"
                  aside={
                    !loading &&
                    `${plural(today.length, "cita", "citas")} hoy, ${plural(metrics.todayPending, "por confirmar", "por confirmar")}`
                  }
                />
                {loading ? (
                  <Skeleton className="h-28 rounded-xl" />
                ) : bounds ? (
                  <DayRibbon
                    bounds={bounds}
                    now={now}
                    appointments={today}
                    schedules={schedules}
                    // Con varias agendas, en la franja del día sólo los bloqueos de todo el negocio.
                    blockedTimes={agendas.multiple ? blockedTimes.filter((block) => block.professionalId === null) : blockedTimes}
                    nextId={next?.date === now.date ? next.id : null}
                    clientName={clientName}
                    onOpen={dialogs.openDetails}
                  />
                ) : (
                  <p className="rounded-xl bg-muted px-4 py-6 text-center text-muted-foreground">
                    Hoy no atiendes según tu horario.{" "}
                    {can("schedule.manage") && (
                      <Link to="/dashboard/schedule" className="font-semibold text-ink underline underline-offset-4">
                        Revisar mis horarios
                      </Link>
                    )}
                  </p>
                )}
              </DashCard>

              {!loading && (
                <TodayList
                  professionalOf={agendas.multiple ? (appointment) => agendas.byId(appointment.professionalId) : undefined}
                  appointments={today}
                  now={now}
                  nextId={next?.date === now.date ? next.id : null}
                  clientName={clientName}
                  serviceName={serviceName}
                  onOpen={dialogs.openDetails}
                  onConfirm={confirm}
                  confirmingIds={confirmingIds}
                />
              )}

              {/* La semana y el mes, en la columna principal: se leen después del día. */}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-[minmax(0,1fr)_15rem]">
                <WeekBars appointments={appointments} now={now} />
                <dl className="grid grid-cols-2 content-start gap-6 sm:grid-cols-1">
                  <KpiTile label="Ingresos del mes" value={loading ? "…" : formatCurrency(metrics.monthRevenue, business?.currency)} />
                  <KpiTile label="Clientes activos" value={loading ? "…" : metrics.activeClients} />
                </dl>
              </div>
            </div>

            <aside className={cn("grid grid-cols-1 content-start gap-6 xl:grid-cols-1", pending.length > 0 && "md:grid-cols-2")}>
              {pending.length > 0 && (
                <PendingBookings
                  appointments={pending}
                  total={allPending.length}
                  now={now}
                  clientName={clientName}
                  serviceName={serviceName}
                  onOpen={dialogs.openDetails}
                  onConfirm={confirm}
                  confirmingIds={confirmingIds}
                />
              )}
              {business && <BookingLinkCard slug={business.slug} name={business.name} />}
            </aside>
          </div>
        </>
      ) : (
        <HomeSkeleton />
      )}

      {dialogs.dialogs}
      <ClientFormDialog open={quickDialog === "client"} onOpenChange={closeQuickDialog} />
      <BlockedTimeFormDialog open={quickDialog === "block"} onOpenChange={closeQuickDialog} />
    </div>
  );
}

/** Inicio mientras llegan sus datos: la forma de la página, para que nada salte cuando aparece. */
function HomeSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]" aria-hidden>
      <Skeleton className="h-72 rounded-2xl xl:col-span-2" />
      <div className="min-w-0 space-y-6">
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
      <div className="grid grid-cols-1 content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    </div>
  );
}
