import { ChevronRight, DoorOpen, Home, Video } from "@/components/icons";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { ClientConfirmedBadge } from "@/features/appointments/client-confirmed-badge";
import { ReceiptBadge } from "@/features/appointments/receipt-badge";
import { ProfessionalDot } from "@/features/professionals/professional-select";
import type { ReactNode } from "react";
import { plural } from "@/lib/format";
import { timeToMinutes, type ZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { Appointment, Professional } from "@/types";
import { DashCard, DashCardHeader } from "./dash-card";

interface TodayListProps {
  appointments: Appointment[];
  now: ZonedNow;
  /** La cita que ya se muestra arriba (Tu siguiente cita): no se repite aquí. */
  nextId: string | null;
  /** Los nombres de los pacientes de la cita ("Ana Torres y Carlos Pérez"). */
  clientName: (appointment: Appointment) => string;
  serviceName: (id: string) => string;
  onOpen: (appointment: Appointment) => void;
  onConfirm: (appointment: Appointment) => void;
  /** Las que se están confirmando. */
  confirmingIds: ReadonlySet<string>;
  /** Con varias agendas: de quién es cada cita. */
  professionalOf?: (appointment: Appointment) => Pick<Professional, "displayName" | "color"> | undefined;
  /** «6 citas, 2 atendidas». */
  summary: string;
  /** Si hoy no se atiende, qué decir en vez de la lista vacía. */
  closed?: ReactNode;
  className?: string;
}

/** Lo que queda de hoy, en filas cortas; lo ya atendido se pliega para no ocupar la vista. */
export function TodayList({
  appointments,
  now,
  nextId,
  clientName,
  serviceName,
  onOpen,
  onConfirm,
  confirmingIds,
  professionalOf,
  summary,
  closed,
  className,
}: TodayListProps) {
  const done = appointments.filter((a) => timeToMinutes(a.endTime) <= now.minutes);
  const later = appointments.filter((a) => timeToMinutes(a.endTime) > now.minutes && a.id !== nextId);

  const row = (appointment: Appointment, muted = false) => (
    <li key={appointment.id} className={cn("flex items-center gap-3 py-3", muted && "opacity-70")}>
      <button
        type="button"
        onClick={() => onOpen(appointment)}
        className="-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-1 text-left sm:gap-4 transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="w-13 shrink-0 text-base font-bold text-ink tabular-nums">{appointment.startTime}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
            <span className="wrap-anywhere">{clientName(appointment)}</span>
            <StatusBadge status={appointment.status} className={cn("sm:hidden", appointment.status === "pending" && !muted && "hidden")} />
            {appointment.arrivedAt && appointment.status !== "completed" && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-highlight/60 px-2 py-0.5 text-xs text-ink">
                <DoorOpen className="size-3" aria-hidden /> Llegó
              </span>
            )}
            {/* Confirmó que va desde su email (spec 010): así se ve a quién llamar. Al llegar, ya no hace falta. */}
            {!appointment.arrivedAt && (appointment.status === "pending" || appointment.status === "confirmed") && (
              <ClientConfirmedBadge appointment={appointment} short className="font-normal" />
            )}
            <ReceiptBadge appointment={appointment} />
          </span>
          <span className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
            {appointment.homeVisit && <Home className="size-3.5 shrink-0 text-ink" aria-label="A domicilio" />}
            {appointment.isVirtual && <Video className="size-3.5 shrink-0 text-ink" aria-label="Virtual" />}
            <span>
              {serviceName(appointment.serviceId)}, hasta las {appointment.endTime}
            </span>
            {professionalOf?.(appointment) && (
              <span className="inline-flex items-center gap-1.5">
                <ProfessionalDot color={professionalOf(appointment)!.color} className="size-2" />
                {professionalOf(appointment)!.displayName}
              </span>
            )}
          </span>
        </span>
        <StatusBadge status={appointment.status} className="max-sm:hidden" />
      </button>
      {appointment.status === "pending" && !muted && (
        <Button size="sm" variant="outline" disabled={confirmingIds.has(appointment.id)} onClick={() => onConfirm(appointment)}>
          Confirmar
        </Button>
      )}
    </li>
  );

  return (
    <DashCard aria-labelledby="today-heading" className={className}>
      <DashCardHeader id="today-heading" title="Lo que queda de hoy" aside={summary} />
      {later.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {closed && !nextId ? closed : nextId ? "Después de tu siguiente cita no tienes más por hoy." : "No te quedan citas por hoy."}
        </p>
      ) : (
        <ul className="-mt-3 divide-y">{later.map((appointment) => row(appointment))}</ul>
      )}
      {done.length > 0 && (
        <details className="group mt-3 border-t">
          <summary className="flex cursor-pointer list-none items-center gap-2 py-3 text-sm font-semibold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 transition-transform duration-150 group-open:rotate-90" aria-hidden />
            Ya atendidas hoy: {plural(done.length, "cita", "citas")}
          </summary>
          <ul className="divide-y">{done.map((appointment) => row(appointment, true))}</ul>
        </details>
      )}
    </DashCard>
  );
}
