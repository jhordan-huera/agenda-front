import { CalendarOff, CalendarPlus, UserPlus } from "@/components/icons";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { MoreActions } from "@/components/shared/more-actions";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { appointmentClientIds, getAppointmentClientNames, getServiceName, getUpcomingAppointments } from "@/features/appointments/appointment-utils";
import { useAppointmentDialogs } from "@/features/appointments/use-appointment-dialogs";
import { usePermissions } from "@/features/auth/use-permissions";
import { ClientFormDialog } from "@/features/clients/client-form-dialog";
import { BookingLinkCard } from "@/features/dashboard/booking-link-card";
import { KpiTile } from "@/features/dashboard/dash-card";
import { getDashboardMetrics, getGreeting } from "@/features/dashboard/dashboard-metrics";
import { dayBounds, freeHoursLeft } from "@/features/dashboard/day-plan";
import { NextUp } from "@/features/dashboard/next-up";
import { PendingSheet } from "@/features/dashboard/pending-sheet";
import { PlanLimitBanner } from "@/features/dashboard/plan-limit-banner";
import { TodayList } from "@/features/dashboard/today-list";
import { todayTodo } from "@/features/dashboard/today-todo";
import { TodoCard } from "@/features/dashboard/todo-card";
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
import type { Appointment } from "@/types";

type QuickDialog = "client" | "block" | null;

/**
 * Inicio (specs 082 y 083), en una vista: quién sigue y lo que queda de hoy; al lado, lo que pide atención, la semana, el mes y el enlace de
 * reservas. En el celular, una sola columna en el orden de `order-…`. En un negocio nuevo, primero los «Primeros pasos».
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
  const [pendingOpen, setPendingOpen] = useState(false);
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
  const pending = upcoming.filter((a) => a.status === "pending");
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

  const blockTime = can("schedule.manage");
  const scan = can("appointments.manage") && business?.loyaltyAllowed;

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageTitle title="Inicio" />
      <PageHeader
        title={
          <>
            <span className="sm:hidden">{capitalize(formatDate(now.date, "EEE d 'de' MMMM").replace(".", ""))}</span>
            <span className="max-sm:hidden">{capitalize(formatDate(now.date, "EEEE d 'de' MMMM"))}</span>
          </>
        }
        // Con su ancho, los botones caben en una fila (con «Escanear», spec 052).
        description={<span className="block max-w-lg">{ready ? summary : "…"}</span>}
        actions={
          <>
            {blockTime && (
              <Button variant="outline" size="lg" onClick={() => setQuickDialog("block")}>
                <CalendarOff /> Bloquear horario
              </Button>
            )}
            {/* Sólo el ícono, para que la fecha quepa en una línea. */}
            <Button variant="outline" size="icon-lg" aria-label="Nuevo cliente" title="Nuevo cliente" onClick={() => setQuickDialog("client")}>
              <UserPlus />
            </Button>
            {/* El QR de la tarjeta del paciente (spec 052): marca su cita de hoy como atendida. */}
            {scan && <ScanButton compact />}
            {/* Con la barra de abajo (spec 083), «Nueva cita» es su botón «+». */}
            <Button size="lg" className="max-lg:hidden" onClick={() => dialogs.openCreate()}>
              <CalendarPlus /> Nueva cita
            </Button>
          </>
        }
        mobileActions={
          <>
            {scan && <ScanButton iconOnly />}
            <MoreActions
              actions={[
                { label: "Nuevo cliente", icon: UserPlus, onSelect: () => setQuickDialog("client") },
                ...(blockTime ? [{ label: "Bloquear horario", icon: CalendarOff, onSelect: () => setQuickDialog("block") }] : []),
              ]}
            />
          </>
        }
      />

      <InstallAppCard className="lg:hidden" />

      {ready ? (
        <>
          <PlanLimitBanner />

          <div className="@container">
            <div className="flex flex-col gap-4 @[52rem]:grid @[52rem]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] @[52rem]:items-start @[52rem]:gap-5">
              {business && <FirstStepsCard business={business} onCreateAppointment={() => dialogs.openCreate()} className="@[52rem]:-order-1 @[52rem]:col-span-2" />}

              <div className="contents @[52rem]:flex @[52rem]:min-w-0 @[52rem]:flex-col @[52rem]:gap-5">
                {appointmentsQuery.isError ? (
                  <ErrorState onRetry={() => appointmentsQuery.refetch()} />
                ) : (
                  <>
                    <NextUp
                      className="order-1"
                      appointment={next}
                      clients={next ? appointmentClientIds(next).flatMap((id) => clientsById.get(id) ?? []) : []}
                      serviceName={next ? serviceName(next.serviceId) : ""}
                      business={business ?? undefined}
                      now={now}
                      onOpen={dialogs.openDetails}
                      onCreate={() => dialogs.openCreate()}
                    />
                    <TodayList
                      className="order-4"
                      summary={todaySummary}
                      closed={
                        !bounds && (
                          <>
                            Hoy no atiendes según tu horario.{" "}
                            {blockTime && (
                              <Link to="/dashboard/schedule" className="font-semibold text-ink underline underline-offset-4">
                                Revisar mis horarios
                              </Link>
                            )}
                          </>
                        )
                      }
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
                  </>
                )}
                <dl className="order-6 grid grid-cols-2 gap-4">
                  <KpiTile label="Ingresos del mes" value={formatCurrency(metrics.monthRevenue, business?.currency)} />
                  <KpiTile label="Clientes activos" value={metrics.activeClients} />
                </dl>
                {business && <BookingLinkCard className="order-7" slug={business.slug} name={business.name} />}
              </div>

              <div className="contents @[52rem]:flex @[52rem]:min-w-0 @[52rem]:flex-col @[52rem]:gap-5">
                <TodoCard className="order-3" items={todo} onOpen={dialogs.openDetails} onPending={pending.length > 1 ? () => setPendingOpen(true) : null} />
                <WeekBars className="order-5" appointments={appointments} now={now} />
              </div>
            </div>
          </div>
        </>
      ) : (
        <HomeSkeleton />
      )}

      {dialogs.dialogs}
      <PendingSheet
        open={pendingOpen}
        onOpenChange={setPendingOpen}
        appointments={pending}
        now={now}
        clientName={clientName}
        serviceName={serviceName}
        onOpen={dialogs.openDetails}
        onConfirm={confirm}
        confirmingIds={confirmingIds}
      />
      <ClientFormDialog open={quickDialog === "client"} onOpenChange={closeQuickDialog} />
      <BlockedTimeFormDialog open={quickDialog === "block"} onOpenChange={closeQuickDialog} />
    </div>
  );
}

/** Inicio mientras llegan sus datos: la forma de la página, para que nada salte cuando aparece. */
function HomeSkeleton() {
  return (
    <div className="@container" aria-hidden>
      <div className="grid grid-cols-1 gap-4 @[52rem]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] @[52rem]:gap-5">
        <div className="space-y-4 @[52rem]:space-y-5">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
        <div className="space-y-4 @[52rem]:space-y-5">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
