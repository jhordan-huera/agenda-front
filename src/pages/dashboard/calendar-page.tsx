import { CalendarCheck, CalendarClock, CalendarOff, ChevronLeft, ChevronRight, ClipboardCheck, Hourglass, Loader2, Plus, ReceiptText, X } from "@/components/icons";
import { useState, type ComponentProps } from "react";
import { useSearchParams } from "react-router";
import { ErrorState } from "@/components/shared/error-state";
import { MoreActions } from "@/components/shared/more-actions";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToClose } from "@/features/appointments/to-close/to-close-context";
import { useAppointmentDialogs } from "@/features/appointments/use-appointment-dialogs";
import { usePermissions } from "@/features/auth/use-permissions";
import {
  CALENDAR_VIEWS,
  DEFAULT_BOARD_PERIOD,
  getBoardDays,
  getHourRange,
  getRangeLabel,
  getVisibleDays,
  isCalendarPeriod,
  isCalendarView,
  shiftDate,
  type CalendarPeriod,
  type CalendarView,
} from "@/features/calendar/calendar-utils";
import { AgendaListView } from "@/features/calendar/agenda-list-view";
import { CalendarFilters } from "@/features/calendar/calendar-filters";
import { useDayMode } from "@/features/calendar/day-mode";
import { WeekStrip } from "@/features/calendar/week-strip";
import { BoardPeriodSelect, BoardView } from "@/features/calendar/board-view";
import { MonthView } from "@/features/calendar/month-view";
import { StatusLegend } from "@/features/calendar/status-legend";
import { TimeGridView, type GridColumn } from "@/features/calendar/time-grid-view";
import { ALL_AGENDAS, ProfessionalSelect } from "@/features/professionals/professional-select";
import { useAgendas } from "@/features/professionals/use-agendas";
import { BlockedTimeFormDialog } from "@/features/schedule/blocked-time-form-dialog";
import { ClientFormDialog } from "@/features/clients/client-form-dialog";
import { ControlRemindersSheet } from "@/features/control-reminders/control-reminders-sheet";
import { ScanButton } from "@/features/loyalty/scan-dialog";
import { WaitlistSheet } from "@/features/waitlist/waitlist-sheet";
import { useControlReminders } from "@/hooks/queries/use-control-reminders";
import { useCloseWaitlistEntry, useWaitlist } from "@/hooks/queries/use-waitlist";
import { WAITLIST_PARAM } from "@/lib/constants/notices";
import type { ControlReminder, WaitlistEntry } from "@/types";
import { useCurrentBusiness } from "@/hooks/queries/use-account";
import { useAppointments, useMoveAppointment } from "@/hooks/queries/use-appointments";
import { useLookups } from "@/hooks/queries/use-lookups";
import { useBlockedTimes, useSchedules } from "@/hooks/queries/use-schedule";
import { useBusinessNow } from "@/hooks/use-business-now";
import { useMediaQuery } from "@/hooks/use-media-query";
import { findAppointmentBlock, offersService } from "@/lib/availability";
import { BLOCKING_STATUSES } from "@/lib/constants/appointment-status";
import { paymentRemindersOf } from "@/lib/constants/business";
import { formatDate } from "@/lib/format";
import { isMissingReceipt } from "@/lib/payment-reminders";
import { minutesToTime, timeToMinutes } from "@/lib/time";
import { dateField } from "@/lib/validations/fields";
import type { Appointment } from "@/types";

export default function CalendarPage() {
  const { data: business } = useCurrentBusiness();
  const now = useBusinessNow(business?.timezone);
  const [searchParams, setSearchParams] = useSearchParams();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  // Vista por defecto: semana en escritorio, día en móvil.
  const [defaultView] = useState<CalendarView>(isDesktop ? "week" : "day");
  const [showCancelled, setShowCancelled] = useState(true);
  // «Sólo sin comprobante» (spec 039): sólo en los negocios con «Pedir el comprobante de pago».
  const [onlyMissingReceipt, setOnlyMissingReceipt] = useState(false);
  const paymentReminders = paymentRemindersOf(business).enabled;
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const { can } = usePermissions();
  // «Por cerrar (N)» (spec 018): las citas que ya terminaron y siguen pendientes o confirmadas.
  const toClose = useToClose();
  const toCloseTotal = toClose && !toClose.count.hidden ? toClose.count.total : 0;

  // La vista y la fecha viven en la URL (?view=week&date=2026-10-01): enlaces compartibles.
  const viewParam = searchParams.get("view");
  const dateParam = searchParams.get("date") ?? "";
  const view = isCalendarView(viewParam) ? viewParam : defaultView;
  const date = dateField.safeParse(dateParam).success ? dateParam : now.date;
  // El tablero (spec 034) muestra las citas de un día, una semana (por defecto) o un mes: ?view=board&range=month.
  const rangeParam = searchParams.get("range");
  const boardPeriod: CalendarPeriod = isCalendarPeriod(rangeParam) ? rangeParam : DEFAULT_BOARD_PERIOD;
  // El periodo que usan las flechas, el título y la consulta: el de la vista o, en el tablero, el suyo.
  const period: CalendarPeriod = view === "board" ? boardPeriod : view;
  // Con varias agendas: ?agenda=<id> muestra la de un profesional; sin él, todas.
  const agendas = useAgendas();
  const agendaParam = searchParams.get("agenda");
  const agenda = agendas.multiple && agendas.selectable.some((p) => p.id === agendaParam) ? agendaParam! : ALL_AGENDAS;
  const navigate = (next: { view?: CalendarView; date?: string; agenda?: string; range?: CalendarPeriod }) => {
    const nextAgenda = next.agenda ?? agenda;
    const nextView = next.view ?? view;
    const nextRange = next.range ?? boardPeriod;
    setSearchParams(
      {
        view: nextView,
        date: next.date ?? date,
        ...(nextView === "board" && nextRange !== DEFAULT_BOARD_PERIOD && { range: nextRange }),
        ...(nextAgenda !== ALL_AGENDAS && { agenda: nextAgenda }),
      },
      { replace: true },
    );
  };

  const days = view === "board" ? getBoardDays(boardPeriod, date) : getVisibleDays(period, date);
  // En el celular, el día lleva encima su semana con cuántas citas tiene cada día (spec 083): se piden las de toda la semana y las flechas
  // pasan de semana en semana.
  const stripDays = !isDesktop && view === "day" ? getVisibleDays("week", date) : null;
  const step: CalendarPeriod = stripDays ? "week" : period;
  const [dayMode, setDayMode] = useDayMode();
  const loadedDays = stripDays ?? days;
  const appointmentsQuery = useAppointments({ from: loadedDays[0], to: loadedDays.at(-1) }, { keepPrevious: true });
  const { data: allSchedules = [] } = useSchedules();
  const { data: blockedTimes = [] } = useBlockedTimes();
  const { clients, clientsById, servicesById } = useLookups();

  // La lista de espera (spec 047), sólo en los negocios que la tienen encendida. `?espera=1` (los avisos de la
  // campana) la abre; el parámetro se quita para que no vuelva a abrirse al recargar.
  const waitlistOn = business?.bookingSettings.waitlist === true;
  const waitlist = useWaitlist(waitlistOn);
  const waitlistCount = (waitlist.data ?? []).filter(
    (entry) => agenda === ALL_AGENDAS || entry.professionalId === agenda || entry.professionalId === null,
  ).length;
  const [waitlistOpenState, setWaitlistOpenState] = useState(false);
  const openWaitlistParam = searchParams.get(WAITLIST_PARAM) === "1";
  const waitlistOpen = waitlistOpenState || openWaitlistParam;
  const setWaitlistOpen = (open: boolean) => {
    setWaitlistOpenState(open);
    if (!open && openWaitlistParam) {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete(WAITLIST_PARAM);
          return next;
        },
        { replace: true },
      );
    }
  };
  const closeWaitlistEntry = useCloseWaitlistEntry();
  // «Agendar»: si ya es paciente (su ficha o el mismo email o teléfono), la cita nueva sale con él; si no, primero
  // «Nuevo cliente» con sus datos. Al guardar la cita, sale de la lista.
  const [newClientFor, setNewClientFor] = useState<WaitlistEntry | null>(null);
  const digits = (value: string) => value.replace(/\D/g, "").slice(-9);
  const scheduleFromWaitlist = (entry: WaitlistEntry, clientId?: string) => {
    const match =
      clientId ??
      entry.clientId ??
      clients.find(
        (client) =>
          (entry.email && client.email?.toLowerCase() === entry.email.toLowerCase()) ||
          (entry.phone && client.phone && digits(client.phone) === digits(entry.phone)),
      )?.id;
    setWaitlistOpen(false);
    if (!match) {
      setNewClientFor(entry);
      return;
    }
    dialogs.openCreate({
      clientId: match,
      serviceId: entry.serviceId,
      professionalId: entry.professionalId ?? (agenda !== ALL_AGENDAS ? agenda : undefined),
      onCreated: () => closeWaitlistEntry.mutate({ entryId: entry.id, reason: "scheduled" }),
    });
  };
  // ?appointment=<id> (enlace del email "Comprobante de pago"): abre la ficha de esa cita.
  const dialogs = useAppointmentDialogs(searchParams.get("appointment"));

  // Los controles (spec 051): sólo si algún servicio tiene «Volver en». «Agendar» abre la cita nueva con el paciente, el
  // servicio y el profesional; al guardarla, el control sale solo (ya tiene una cita por delante).
  const controlsOn = [...servicesById.values()].some((service) => service.returnAfterDays);
  const controlReminders = useControlReminders(controlsOn);
  const controlCount = (controlReminders.data ?? []).filter((control) => agenda === ALL_AGENDAS || control.professionalId === agenda).length;
  const [controlsOpen, setControlsOpen] = useState(false);
  const scheduleControl = (control: ControlReminder) => {
    setControlsOpen(false);
    dialogs.openCreate({ clientId: control.clientId, serviceId: control.serviceId, professionalId: control.professionalId });
  };

  const professionalsById = new Map(agendas.all.map((p) => [p.id, p]));
  // «Sin comprobante» (spec 039): la misma regla que la ficha de la cita; sin el interruptor, ninguna.
  const missingReceipt = paymentReminders
    ? (appointment: Appointment) => isMissingReceipt(appointment, business, professionalsById.get(appointment.professionalId), now)
    : undefined;
  const filterByReceipt = onlyMissingReceipt && missingReceipt !== undefined;
  const matching = (appointmentsQuery.data ?? []).filter(
    (appointment) =>
      (showCancelled || appointment.status !== "cancelled") &&
      (agenda === ALL_AGENDAS || appointment.professionalId === agenda) &&
      (!filterByReceipt || missingReceipt(appointment)),
  );
  const appointments = stripDays ? matching.filter((appointment) => appointment.date === date) : matching;
  const dayCounts = new Map<string, number>();
  for (const { date: day, status } of matching) if (status !== "cancelled") dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
  const schedules = agenda === ALL_AGENDAS ? allSchedules : allSchedules.filter((s) => s.professionalId === agenda);
  const { startHour, endHour } = getHourRange(schedules, appointments);
  // Arrastrar citas pendientes o confirmadas a otra hora, otro día o (vista Día) otro profesional.
  const moveAppointment = useMoveAppointment();
  const move: ComponentProps<typeof TimeGridView>["move"] = can("appointments.manage")
    ? {
        canMove: (appointment) => appointment.status === "pending" || appointment.status === "confirmed",
        check: (appointment, target) => {
          if (target.date < now.date || (target.date === now.date && target.start < now.minutes)) return "Esa hora ya pasó";
          const professional = professionalsById.get(target.professionalId);
          if (!professional?.isActive) return `${professional?.displayName ?? "Ese profesional"} está inactivo`;
          if (!offersService(professional, appointment.serviceId)) {
            return `${professional.displayName} no atiende ${servicesById.get(appointment.serviceId)?.name ?? "este servicio"}`;
          }
          const busy = (appointmentsQuery.data ?? []).some(
            (other) =>
              other.id !== appointment.id &&
              other.date === target.date &&
              other.professionalId === target.professionalId &&
              BLOCKING_STATUSES.has(other.status) &&
              timeToMinutes(other.startTime) < target.end &&
              target.start < timeToMinutes(other.endTime),
          );
          if (busy) return "Esa hora ya está ocupada";
          // Encima de un bloqueo, sólo desde «Editar», donde se avisa y se guarda «igualmente» (2026-12-15).
          const block = findAppointmentBlock(blockedTimes, {
            status: appointment.status,
            professionalId: target.professionalId,
            date: target.date,
            startTime: minutesToTime(target.start),
            endTime: minutesToTime(target.end),
          });
          return block ? `Horario bloqueado (${block.reason})` : null;
        },
        onMove: (appointment, target) => {
          const startTime = minutesToTime(target.start);
          const moved = { ...appointment, date: target.date, startTime, endTime: minutesToTime(target.end), professionalId: target.professionalId };
          const otherAgenda = target.professionalId !== appointment.professionalId ? professionalsById.get(target.professionalId) : undefined;
          void moveAppointment(
            appointment,
            moved,
            `Cita movida al ${formatDate(target.date, "EEEE d 'de' MMMM")} a las ${startTime}${otherAgenda ? ` con ${otherAgenda.displayName}` : ""}`,
          );
        },
      }
    : undefined;
  // Columnas: con un profesional elegido, sus días; con todas las agendas en la vista Día, una por profesional
  // (también las inactivas que tengan citas ese día).
  const columns: GridColumn[] | undefined =
    agenda !== ALL_AGENDAS
      ? days.map((day) => ({ key: day, day, professionalId: agenda }))
      : view === "day" && agendas.multiple
        ? agendas.all
            .filter((p) => p.isActive || appointments.some((a) => a.professionalId === p.id))
            .map((p) => ({ key: p.id, day: date, professionalId: p.id, heading: p }))
        : undefined;
  // En el celular, tarjetas (spec 083). La rejilla sólo si se eligió «Por horas» y cabe: un día de una sola agenda.
  const manyColumns = columns !== undefined && columns.length > 1;
  const asCards = !isDesktop && (view === "week" || (view === "day" && (dayMode === "tarjetas" || manyColumns)));

  const scan = can("appointments.manage") && business?.loyaltyAllowed;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageTitle title="Agenda" />
      <PageHeader
        title="Agenda"
        description={
          // Con su ancho, los botones caben en una fila (con «Escanear», spec 052).
          <span className="block max-w-lg max-sm:hidden">
            {agendas.multiple ? "Las citas de todos los profesionales, por día, semana, mes o en el tablero." : "Gestiona tus citas por día, semana, mes o en el tablero."}
          </span>
        }
        actions={
          <>
            {toCloseTotal > 0 && (
              <Button size="lg" variant="outline" onClick={toClose?.open}>
                <ClipboardCheck /> Por cerrar ({toCloseTotal})
              </Button>
            )}
            {waitlistOn && (
              <Button size="lg" variant="outline" onClick={() => setWaitlistOpen(true)}>
                <Hourglass /> Lista de espera{waitlist.data ? ` (${waitlistCount})` : ""}
              </Button>
            )}
            {controlsOn && (
              <Button size="lg" variant="outline" onClick={() => setControlsOpen(true)}>
                <CalendarClock /> Controles{controlReminders.data ? ` (${controlCount})` : ""}
              </Button>
            )}
            {can("schedule.manage") && (
              <Button size="lg" variant="outline" onClick={() => setBlockDialogOpen(true)}>
                <CalendarOff /> Bloquear horario
              </Button>
            )}
            {/* El QR de la tarjeta del paciente (spec 052): marca su cita de hoy como atendida. */}
            {scan && <ScanButton compact />}
            {/* Con la barra de abajo (spec 083), «Nueva cita» es su botón «+». */}
            <Button
              size="lg"
              className="max-lg:hidden"
              onClick={() =>
                dialogs.openCreate({
                  date: view === "day" ? date : undefined,
                  professionalId: agenda !== ALL_AGENDAS ? agenda : undefined,
                })
              }
            >
              <Plus /> Nueva cita
            </Button>
          </>
        }
        mobileActions={
          <>
            {scan && <ScanButton iconOnly />}
            <MoreActions
              actions={[
                ...(toCloseTotal > 0 && toClose ? [{ label: "Por cerrar", icon: ClipboardCheck, onSelect: toClose.open, count: toCloseTotal }] : []),
                ...(waitlistOn ? [{ label: "Lista de espera", icon: Hourglass, onSelect: () => setWaitlistOpen(true), count: waitlist.data ? waitlistCount : 0 }] : []),
                ...(controlsOn ? [{ label: "Controles", icon: CalendarClock, onSelect: () => setControlsOpen(true), count: controlReminders.data ? controlCount : 0 }] : []),
                ...(can("schedule.manage") ? [{ label: "Bloquear horario", icon: CalendarOff, onSelect: () => setBlockDialogOpen(true) }] : []),
              ]}
            />
          </>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex shrink-0 items-center rounded-lg border bg-background p-0.5">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={stripDays ? "Semana anterior" : "Periodo anterior"}
              onClick={() => navigate({ date: shiftDate(step, date, -1) })}
            >
              <ChevronLeft />
            </Button>
            {/* En el tablero, «Hoy» es uno de sus periodos (Hoy / Semana / Mes): no se repite aquí. */}
            {view !== "board" && (
              <Button variant="ghost" size="sm" onClick={() => navigate({ date: now.date })}>
                Hoy
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={stripDays ? "Semana siguiente" : "Periodo siguiente"}
              onClick={() => navigate({ date: shiftDate(step, date, 1) })}
            >
              <ChevronRight />
            </Button>
          </div>
          <h2 className="min-w-0 text-base font-semibold max-[320px]:text-[0.8125rem] sm:text-lg" aria-live="polite">
            {stripDays ? (
              <>
                <span className="sr-only">{getRangeLabel("day", date)}</span>
                <span aria-hidden>{getRangeLabel("month", date)}</span>
              </>
            ) : (
              getRangeLabel(period, date)
            )}
          </h2>
          {appointmentsQuery.isFetching && !appointmentsQuery.isPending && (
            <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Actualizando" />
          )}
          {!isDesktop && (
            <div className="ml-auto shrink-0">
              <CalendarFilters
                professionals={agendas.multiple ? agendas.selectable : null}
                agenda={agenda}
                allValue={ALL_AGENDAS}
                onAgenda={(value) => navigate({ agenda: value })}
                showCancelled={showCancelled}
                onShowCancelled={setShowCancelled}
                onlyMissingReceipt={paymentReminders ? onlyMissingReceipt : null}
                onOnlyMissingReceipt={setOnlyMissingReceipt}
                dayMode={dayMode}
                onDayMode={setDayMode}
              />
            </div>
          )}
        </div>
        {stripDays && <WeekStrip days={stripDays} selected={date} today={now.date} counts={dayCounts} onSelect={(day) => navigate({ date: day })} />}
        <Tabs value={view} onValueChange={(value) => navigate({ view: value as CalendarView })}>
          <TabsList className="max-md:w-full">
            {CALENDAR_VIEWS.map((option) => (
              <TabsTrigger key={option.value} value={option.value} className="px-3 max-md:flex-1 max-md:px-1">
                {option.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* En el celular los filtros están en su botón (spec 083): aquí, sólo el periodo del tablero y de quién es la agenda elegida. */}
      {!isDesktop && (view === "board" || agenda !== ALL_AGENDAS) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {view === "board" && (
            <BoardPeriodSelect value={boardPeriod} onChange={(range) => navigate({ range, ...(range === "day" && { date: now.date }) })} />
          )}
          {agenda !== ALL_AGENDAS && (
            <button
              type="button"
              onClick={() => navigate({ agenda: ALL_AGENDAS })}
              className="inline-flex max-w-full items-center gap-2 rounded-full bg-accent py-1 pr-2 pl-3 text-sm font-medium text-ink outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="min-w-0 text-left wrap-anywhere">{professionalsById.get(agenda)?.displayName}</span>
              <X className="size-4 shrink-0" aria-hidden />
              <span className="sr-only">: ver a todos los profesionales</span>
            </button>
          )}
        </div>
      )}
      {isDesktop && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {agendas.multiple && (
            <ProfessionalSelect
              aria-label="Profesional"
              className="sm:w-72 sm:shrink-0"
              professionals={agendas.selectable}
              value={agenda}
              onValueChange={(value) => navigate({ agenda: value })}
              allLabel="Todos los profesionales"
            />
          )}
          {view === "board" ? (
            <BoardPeriodSelect
              value={boardPeriod}
              // «Hoy» lleva al día de hoy; la semana y el mes, a los del día que se está viendo.
              onChange={(range) => navigate({ range, ...(range === "day" && { date: now.date }) })}
            />
          ) : (
            <StatusLegend />
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {paymentReminders && (
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Switch checked={onlyMissingReceipt} onCheckedChange={setOnlyMissingReceipt} size="sm" />
                Sólo sin comprobante
              </label>
            )}
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <Switch checked={showCancelled} onCheckedChange={setShowCancelled} size="sm" />
              Mostrar canceladas
            </label>
          </div>
        </div>
      )}

      {appointmentsQuery.isPending ? (
        <Skeleton className="h-[560px] rounded-xl" />
      ) : appointmentsQuery.isError ? (
        <ErrorState onRetry={() => appointmentsQuery.refetch()} />
      ) : (
        <>
          {appointments.length === 0 && filterByReceipt && (
            <div className="flex items-center gap-3 rounded-xl border border-dashed bg-background p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <ReceiptText className="size-5" aria-hidden />
              </span>
              <p className="text-sm text-muted-foreground">En estas fechas no hay citas sin comprobante.</p>
            </div>
          )}
          {appointments.length === 0 && !filterByReceipt && (
            <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed bg-background p-4 sm:flex-row sm:items-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <CalendarCheck className="size-5" aria-hidden />
              </span>
              <div className="flex-1">
                <p className="font-medium">Tu agenda está libre</p>
                <p className="text-sm text-muted-foreground">Agenda tu primera cita para comenzar.</p>
              </div>
              <Button onClick={() => dialogs.openCreate({ date: view === "day" ? date : undefined })}>
                <Plus /> Crear cita
              </Button>
            </div>
          )}

          {view === "board" ? (
            <BoardView
              appointments={appointments}
              today={now.date}
              clientsById={clientsById}
              servicesById={servicesById}
              professionalsById={agendas.multiple && agenda === ALL_AGENDAS ? professionalsById : undefined}
              canMove={can("appointments.manage")}
              onAppointmentClick={dialogs.openDetails}
              missingReceipt={missingReceipt}
            />
          ) : view === "month" ? (
            <MonthView
              days={days}
              month={date.slice(0, 7)}
              today={now.date}
              appointments={appointments}
              blockedTimes={blockedTimes.filter((block) => block.professionalId === null || block.professionalId === agenda)}
              appointmentBlockedTimes={blockedTimes}
              clientsById={clientsById}
              onDayClick={(day) => navigate({ view: "day", date: day })}
              onAppointmentClick={dialogs.openDetails}
            />
          ) : asCards ? (
            <>
              {view === "day" && dayMode === "horas" && (
                <p className="text-sm text-muted-foreground">Elige un profesional en los filtros para ver su día por horas.</p>
              )}
              <AgendaListView
                days={days}
                appointments={appointments}
                blockedTimes={
                  agenda === ALL_AGENDAS
                    ? blockedTimes
                    : blockedTimes.filter((block) => block.professionalId === null || block.professionalId === agenda)
                }
                professionalsById={agendas.multiple && agenda === ALL_AGENDAS ? professionalsById : undefined}
                now={now}
                clientsById={clientsById}
                servicesById={servicesById}
                onAppointmentClick={dialogs.openDetails}
                onDayClick={(day) => navigate({ view: "day", date: day })}
                missingReceipt={missingReceipt}
              />
            </>
          ) : (
            <TimeGridView
              key={`${view}-${days[0]}`}
              days={days}
              appointments={appointments}
              blockedTimes={blockedTimes}
              schedules={schedules}
              columns={columns}
              professionalsById={agendas.multiple ? professionalsById : undefined}
              now={now}
              startHour={startHour}
              endHour={endHour}
              clientsById={clientsById}
              servicesById={servicesById}
              onSlotClick={(day, startTime, professionalId) =>
                dialogs.openCreate({ date: day, startTime, professionalId: professionalId ?? (agenda !== ALL_AGENDAS ? agenda : undefined) })
              }
              onAppointmentClick={dialogs.openDetails}
              missingReceipt={missingReceipt}
              move={move}
            />
          )}
        </>
      )}

      {dialogs.dialogs}
      {waitlistOn && business && (
        <WaitlistSheet
          open={waitlistOpen}
          onOpenChange={setWaitlistOpen}
          business={business}
          agendaId={agenda !== ALL_AGENDAS ? agenda : null}
          onSchedule={(entry) => scheduleFromWaitlist(entry)}
        />
      )}
      {controlsOn && business && (
        <ControlRemindersSheet
          open={controlsOpen}
          onOpenChange={setControlsOpen}
          business={business}
          agendaId={agenda !== ALL_AGENDAS ? agenda : null}
          onSchedule={scheduleControl}
        />
      )}
      <ClientFormDialog
        open={newClientFor !== null}
        onOpenChange={(open) => !open && setNewClientFor(null)}
        defaultName={newClientFor?.name}
        defaultEmail={newClientFor?.email ?? ""}
        defaultPhone={newClientFor?.phone}
        onSaved={(client) => {
          const entry = newClientFor;
          setNewClientFor(null);
          if (entry) scheduleFromWaitlist(entry, client.id);
        }}
      />
      <BlockedTimeFormDialog
        open={blockDialogOpen}
        onOpenChange={setBlockDialogOpen}
        defaultDate={date}
        defaultProfessionalId={agenda !== ALL_AGENDAS ? agenda : null}
      />
    </div>
  );
}
