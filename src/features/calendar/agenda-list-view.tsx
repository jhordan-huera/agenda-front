import { CalendarOff, ChevronRight, Home, Video } from "@/components/icons";
import { StatusBadge } from "@/components/shared/status-badge";
import { VerifyBadge } from "@/components/shared/verify-badge";
import { ClientConfirmedBadge } from "@/features/appointments/client-confirmed-badge";
import { InsideBlockBadge } from "@/features/appointments/inside-block-badge";
import { MissingReceiptBadge, PaysAtVisitBadge, ReceiptBadge } from "@/features/appointments/receipt-badge";
import { findAppointmentBlock, getBlockedRanges } from "@/lib/availability";
import { APPOINTMENT_STATUS_CONFIG } from "@/lib/constants/appointment-status";
import { capitalize, formatDate, formatTimeRange, plural } from "@/lib/format";
import { minutesToTime, timeToMinutes, type ZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { Appointment, BlockedTime, Client, ISODate, Professional, Service } from "@/types";
import { clientsToVerify, getAppointmentClientNames } from "@/features/appointments/appointment-utils";
import { ProfessionalDot } from "@/features/professionals/professional-select";

interface AgendaListViewProps {
  days: ISODate[];
  appointments: Appointment[];
  blockedTimes: BlockedTime[];
  /** Con varias agendas a la vez: quién atiende cada cita (y de quién es cada bloqueo). */
  professionalsById?: Map<string, Pick<Professional, "displayName" | "color">>;
  now: ZonedNow;
  clientsById: Map<string, Client>;
  servicesById: Map<string, Service>;
  onAppointmentClick: (appointment: Appointment) => void;
  /** «Sin comprobante» (spec 039): la cita lleva su marca (sin la función, ninguna). */
  missingReceipt?: (appointment: Appointment) => boolean;
  /** Tocar la cabecera de un día (vista Semana) abre ese día. */
  onDayClick: (day: ISODate) => void;
}

type Item =
  | { kind: "appointment"; start: number; appointment: Appointment }
  | { kind: "block"; start: number; end: number; block: BlockedTime };

/**
 * La agenda en tarjetas para el móvil, donde la rejilla no cabe: la semana agrupada por días o, en la
 * vista Día con todas las agendas, las citas de todos los profesionales por hora.
 */
export function AgendaListView({ days, onDayClick, ...props }: AgendaListViewProps) {
  if (days.length === 1) return <DayItems day={days[0]} {...props} />;
  return (
    <div className="space-y-5">
      {days.map((day) => {
        const count = props.appointments.filter((a) => a.date === day).length;
        const isToday = day === props.now.date;
        return (
          <section key={day} aria-label={capitalize(formatDate(day, "EEEE d 'de' MMMM"))} className="space-y-2">
            <button
              type="button"
              onClick={() => onDayClick(day)}
              className="flex w-full items-center gap-3 rounded-lg py-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span
                className={cn(
                  "flex size-10 shrink-0 flex-col items-center justify-center rounded-full border bg-background leading-none",
                  isToday && "border-primary bg-primary text-primary-foreground",
                )}
              >
                <span className="text-[10px] uppercase">{formatDate(day, "EEE")}</span>
                <span className="text-sm font-bold">{formatDate(day, "d")}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {capitalize(formatDate(day, "EEEE d 'de' MMMM"))}
                  {isToday && <span className="ml-1.5 text-sm font-medium text-primary">· Hoy</span>}
                </span>
                <span className="block text-sm text-muted-foreground">{count ? plural(count, "cita", "citas") : "Sin citas"}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
            <DayItems day={day} {...props} />
          </section>
        );
      })}
    </div>
  );
}

function DayItems({
  day,
  appointments,
  blockedTimes,
  professionalsById,
  clientsById,
  servicesById,
  onAppointmentClick,
  missingReceipt,
  now,
}: Omit<AgendaListViewProps, "days" | "onDayClick"> & { day: ISODate }) {
  const items: Item[] = [
    ...blockedTimes.flatMap((block) =>
      getBlockedRanges([block], day).map((range): Item => ({ kind: "block", start: range.start, end: range.end, block })),
    ),
    ...appointments
      .filter((a) => a.date === day)
      .map((appointment): Item => ({ kind: "appointment", start: timeToMinutes(appointment.startTime), appointment })),
  ].sort((a, b) => a.start - b.start || (a.kind === "block" ? -1 : 1));
  if (items.length === 0) return null;
  // Hoy, una línea en la hora actual: arriba lo que ya empezó, abajo lo que viene.
  const nowIndex = day === now.date ? items.findIndex((item) => item.start > now.minutes) : -1;

  return (
    <ul className="space-y-2">
      {items.map((item, index) => {
        const nowLine = index === nowIndex && index > 0 && <NowLine now={now} />;
        if (item.kind === "block") {
          const owner = item.block.professionalId ? professionalsById?.get(item.block.professionalId) : undefined;
          return (
            <li key={`${item.block.id}-${day}`} className="space-y-2">
              {nowLine}
              <div className="bg-hatch flex items-center gap-2.5 rounded-xl border border-dashed bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
              <CalendarOff className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 wrap-anywhere">
                <span className="font-medium text-foreground tabular-nums">
                  {item.block.allDay ? "Todo el día" : formatTimeRange(minutesToTime(item.start), minutesToTime(item.end))}
                </span>
                {" · "}
                {item.block.reason || "Bloqueado"}
                {owner && ` · ${owner.displayName}`}
              </span>
              </div>
            </li>
          );
        }
        const { appointment } = item;
        const status = APPOINTMENT_STATUS_CONFIG[appointment.status];
        const clientName = getAppointmentClientNames(clientsById, appointment, { fallback: "Cliente" });
        const serviceName = servicesById.get(appointment.serviceId)?.name ?? "";
        const professional = professionalsById?.get(appointment.professionalId);
        const cancelled = appointment.status === "cancelled";
        const insideBlock = findAppointmentBlock(blockedTimes, appointment);
        return (
          <li key={appointment.id} className="@container space-y-2">
            {nowLine}
            <button
              type="button"
              onClick={() => onAppointmentClick(appointment)}
              className="relative flex w-full items-start gap-3 overflow-hidden rounded-xl border bg-background py-2 pr-3 pl-4 text-left shadow-xs transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", status.dot)} />
              <span className="w-12 shrink-0 tabular-nums">
                <span className="block text-base leading-tight font-bold text-ink">{appointment.startTime}</span>
                <span className="block text-xs text-muted-foreground">{appointment.endTime}</span>
              </span>
              <span className="min-w-0 flex-1">
                {/* Con muy poco ancho, el estado va debajo del nombre. */}
                <span className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                <span className={cn("flex min-w-0 items-center gap-1.5 leading-tight font-semibold @[18rem]:flex-1", cancelled && "text-muted-foreground line-through")}>
                  {appointment.homeVisit && <Home className="size-3.5 shrink-0" aria-label="A domicilio" />}
                  {appointment.isVirtual && <Video className="size-3.5 shrink-0" aria-label="Virtual" />}
                  <span className="min-w-0 wrap-anywhere">{clientName}</span>
                </span>
                <StatusBadge status={appointment.status} />
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.8125rem] leading-snug text-muted-foreground">
                  {serviceName && <span>{serviceName}</span>}
                  {professional && (
                    <span className="inline-flex items-center gap-1.5">
                      <ProfessionalDot color={professional.color} className="size-2" /> {professional.displayName}
                    </span>
                  )}
                </span>
                <span className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
                  <ClientConfirmedBadge appointment={appointment} short />
                  <ReceiptBadge appointment={appointment} />
                  {missingReceipt?.(appointment) && <MissingReceiptBadge />}
                  <PaysAtVisitBadge appointment={appointment} />
                  {clientsToVerify(clientsById, appointment).length > 0 && <VerifyBadge />}
                  {insideBlock && <InsideBlockBadge reason={insideBlock.reason} />}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function NowLine({ now }: { now: ZonedNow }) {
  return (
    <p className="flex items-center gap-2 text-xs font-bold text-ink tabular-nums">
      <span className="sr-only">Ahora, </span>
      {minutesToTime(now.minutes)}
      <span aria-hidden className="h-0.5 flex-1 rounded-full bg-ink" />
    </p>
  );
}
