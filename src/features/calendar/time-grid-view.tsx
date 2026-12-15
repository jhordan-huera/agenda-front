import { CalendarOff, Home, ReceiptText, ShieldQuestion, UserCheck, Video } from "@/components/icons";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { toast } from "sonner";
import { findAppointmentBlock, getBlockedRanges, getWorkingRanges } from "@/lib/availability";
import { APPOINTMENT_STATUS_CONFIG } from "@/lib/constants/appointment-status";
import { formatDate, formatTimeRange } from "@/lib/format";
import { minutesToTime, type ZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { Appointment, BlockedTime, Client, ISODate, Professional, Schedule, Service } from "@/types";
import { layoutDayEvents } from "./calendar-utils";
import { useAppointmentDrag, type DropTarget } from "./use-appointment-drag";
import { ProfessionalDot } from "@/features/professionals/professional-select";
import { clientConfirmationSummary, clientsToVerify, getAppointmentClientNames } from "@/features/appointments/appointment-utils";

const HOUR_HEIGHT = 56;
const MIN_EVENT_HEIGHT = 22;

/**
 * Una columna de la rejilla: un día (de todas las agendas o de una) o, en la vista Día con varias
 * agendas, la de un profesional (`heading`: su nombre en la cabecera en lugar de la fecha).
 */
export interface GridColumn {
  key: string;
  day: ISODate;
  /** Sólo las citas, el horario y los bloqueos de esa agenda. Sin él: todas (y sólo los bloqueos de todo el negocio). */
  professionalId?: string;
  heading?: Pick<Professional, "displayName" | "color">;
}

interface TimeGridViewProps {
  days: ISODate[];
  /** Por defecto, una columna por día con todas las agendas. */
  columns?: GridColumn[];
  /** Con varias agendas: el color de cada profesional en sus citas. */
  professionalsById?: Map<string, Pick<Professional, "displayName" | "color">>;
  appointments: Appointment[];
  blockedTimes: BlockedTime[];
  schedules: Schedule[];
  now: ZonedNow;
  startHour: number;
  endHour: number;
  clientsById: Map<string, Client>;
  servicesById: Map<string, Service>;
  onSlotClick: (date: ISODate, time: string, professionalId?: string) => void;
  onAppointmentClick: (appointment: Appointment) => void;
  /** «Sin comprobante» (spec 039): la cita lleva su icono (sin la función, ninguna). */
  missingReceipt?: (appointment: Appointment) => boolean;
  /** Arrastrar citas: cuáles se pueden mover, por qué no se pueden soltar en un sitio y qué hacer al soltarlas. */
  move?: {
    canMove: (appointment: Appointment) => boolean;
    check: (appointment: Appointment, target: Omit<DropTarget, "problem" | "columnKey">) => string | null;
    onMove: (appointment: Appointment, target: DropTarget) => void;
  };
}

type DragProps = Pick<ReturnType<typeof useAppointmentDrag>, "dragging" | "startDrag" | "isClickSuppressed">;

/**
 * Vista de rejilla horaria: un día (vista Día) o siete (vista Semana).
 * El padre la remonta (key) al cambiar de rango para recalcular el scroll inicial.
 */
export function TimeGridView(props: TimeGridViewProps) {
  const { days, now, startHour, endHour } = props;
  const gridColumns: GridColumn[] = props.columns ?? days.map((day) => ({ key: day, day }));
  const scrollRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const drag = useAppointmentDrag({
    scrollRef,
    bodyRef,
    columns: gridColumns,
    startHour,
    endHour,
    hourHeight: HOUR_HEIGHT,
    checkDrop: (appointment, target) => props.move?.check(appointment, target) ?? null,
    onDrop: (appointment, target) => props.move?.onMove(appointment, target),
    onRejected: (problem) => toast.error(problem),
  });
  const columns = `3.5rem repeat(${gridColumns.length}, minmax(0, 1fr))`;
  const currentHour = days.includes(now.date) ? Math.floor(now.minutes / 60) : null;

  // Si hoy es visible, la vista arranca desplazada cerca de la hora actual.
  const [initialScrollTop] = useState(() =>
    days.includes(now.date) ? Math.max(0, (now.minutes / 60 - startHour - 1.5) * HOUR_HEIGHT) : 0,
  );
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = initialScrollTop;
  }, [initialScrollTop]);

  return (
    <div ref={scrollRef} className="max-h-[calc(100dvh-16rem)] min-h-96 overflow-auto rounded-xl border bg-background">
      {/* 120 px por columna: la semana entera cabe desde 1280 px con el menú abierto (con 150 el domingo
          quedaba cortado por el borde a 1366 px). Más estrecho, la rejilla se desliza. */}
      <div style={{ minWidth: gridColumns.length > 1 ? Math.max(760, 56 + gridColumns.length * 120) : undefined }}>
        <div className="sticky top-0 z-20 grid border-b bg-background" style={{ gridTemplateColumns: columns }}>
          <div />
          {gridColumns.map(({ key, day, heading }) => {
            const isToday = day === now.date;
            if (heading) {
              return (
                <div key={key} className="flex min-w-0 items-center justify-center gap-1.5 border-l px-2 py-3 text-sm font-semibold">
                  <ProfessionalDot color={heading.color} />
                  <span className="truncate">{heading.displayName}</span>
                </div>
              );
            }
            return (
              <div key={key} className="border-l px-1 py-2 text-center">
                <p className={cn("text-xs text-muted-foreground", isToday && "font-medium text-primary")}>
                  {formatDate(day, "EEE")}
                </p>
                <p
                  className={cn(
                    "mx-auto mt-0.5 flex size-8 items-center justify-center rounded-full text-sm font-semibold",
                    isToday && "bg-primary text-primary-foreground",
                  )}
                >
                  {formatDate(day, "d")}
                </p>
              </div>
            );
          })}
        </div>

        <div ref={bodyRef} className="relative grid" style={{ gridTemplateColumns: columns, height: hours.length * HOUR_HEIGHT }}>
          <div className="relative" aria-hidden>
            {hours.map((hour, i) => (
              <span
                key={hour}
                className={cn(
                  "absolute right-2 -translate-y-1/2 text-[11px] text-muted-foreground tabular-nums",
                  // La hora en curso, marcada con el resaltador como en la agenda de papel.
                  hour === currentHour && "marker font-bold text-ink",
                )}
                style={{ top: i * HOUR_HEIGHT }}
              >
                {i === 0 ? "" : minutesToTime(hour * 60)}
              </span>
            ))}
          </div>
          {gridColumns.map((column) => (
            <DayColumn
              key={column.key}
              column={column}
              {...props}
              dragging={drag.dragging}
              startDrag={drag.startDrag}
              isClickSuppressed={drag.isClickSuppressed}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function DayColumn({
  column,
  professionalsById,
  appointments,
  blockedTimes,
  schedules,
  now,
  startHour,
  endHour,
  clientsById,
  servicesById,
  onSlotClick,
  onAppointmentClick,
  missingReceipt,
  move,
  dragging,
  startDrag,
  isClickSuppressed,
}: TimeGridViewProps & DragProps & { column: GridColumn }) {
  const { day, professionalId } = column;
  const gridStart = startHour * 60;
  const gridEnd = endHour * 60;
  const toY = (minutes: number) => ((Math.min(Math.max(minutes, gridStart), gridEnd) - gridStart) / 60) * HOUR_HEIGHT;

  const events = layoutDayEvents(
    appointments.filter((a) => a.date === day && (!professionalId || a.professionalId === professionalId)),
  );
  // Bloqueos: los de todo el negocio y, en la columna de una agenda, los suyos.
  const blocks = blockedTimes
    .filter((block) => block.professionalId === null || block.professionalId === professionalId)
    .flatMap((block) => getBlockedRanges([block], day).map((range) => ({ ...range, reason: block.reason, id: block.id })));
  // Horario de atención: el de la agenda o, con todas, el de cualquiera de ellas.
  const agendaIds = professionalId ? [professionalId] : [...new Set(schedules.map((s) => s.professionalId))];
  const workingRanges = agendaIds.flatMap((id) => getWorkingRanges(schedules.filter((s) => s.professionalId === id), day));

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    // El clic que llega al soltar una cita arrastrada no crea otra.
    if (isClickSuppressed()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const halfHours = Math.floor(((event.clientY - rect.top) / HOUR_HEIGHT) * 2);
    onSlotClick(day, minutesToTime(Math.min(gridStart + halfHours * 30, gridEnd - 30)), professionalId);
  };

  return (
    <div
      className="relative cursor-cell border-l bg-muted/60"
      onClick={handleClick}
      title="Haz clic en un hueco para crear una cita"
    >
      {workingRanges.map((range, index) => (
        <div
          key={`${range.start}-${index}`}
          className="absolute inset-x-0 bg-background"
          style={{ top: toY(range.start), height: toY(range.end) - toY(range.start) }}
        />
      ))}
      {Array.from({ length: endHour - startHour }, (_, i) => (
        <div key={i} className="pointer-events-none absolute inset-x-0" style={{ top: i * HOUR_HEIGHT, height: HOUR_HEIGHT }}>
          <div className="border-t" />
          <div className="mt-[27px] border-t border-dashed border-border/60" />
        </div>
      ))}
      {blocks.map((block) => (
        <div
          key={`${block.id}-${block.start}`}
          className="bg-hatch pointer-events-none absolute inset-x-0 border-y border-border/60 bg-muted/70 px-1.5 py-1"
          style={{ top: toY(block.start), height: toY(block.end) - toY(block.start) }}
        >
          <span className="text-[11px] font-medium text-muted-foreground">{block.reason}</span>
        </div>
      ))}

      {events.map(({ item: appointment, start, end, lane, lanes }) => {
        const top = toY(start);
        const height = Math.max(toY(end) - top, MIN_EVENT_HEIGHT);
        // Con varios pacientes (sesiones de pareja): todos en el lector de pantalla; en el bloque, hasta dos.
        const clientName = getAppointmentClientNames(clientsById, appointment, { fallback: "Cliente" });
        const shortClientName = getAppointmentClientNames(clientsById, appointment, { fallback: "Cliente", max: 2 });
        // «Por verificar» (spec 009): un icono en el bloque y el texto para el lector de pantalla.
        const toVerify = clientsToVerify(clientsById, appointment).length > 0;
        // «Confirmo que voy» del paciente (spec 010): el icono en el bloque y el texto para el lector de pantalla.
        const confirmation = clientConfirmationSummary(appointment);
        // «Sin comprobante» (spec 039): el icono en el bloque y el texto para el lector de pantalla.
        const withoutReceipt = missingReceipt?.(appointment) ?? false;
        // Quedó dentro de un bloqueo (suyo o de todo el negocio): hay que moverla o cancelarla.
        const insideBlock = findAppointmentBlock(blockedTimes, appointment);
        const serviceName = servicesById.get(appointment.serviceId)?.name ?? "";
        const status = APPOINTMENT_STATUS_CONFIG[appointment.status];
        // Con todas las agendas en la misma columna, el color del profesional junto al nombre.
        const professional = !professionalId ? professionalsById?.get(appointment.professionalId) : undefined;
        const movable = move?.canMove(appointment) ?? false;
        return (
          <button
            key={appointment.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!isClickSuppressed()) onAppointmentClick(appointment);
            }}
            // Arrastrar: con el ratón, al moverla; en el móvil, manteniendo el dedo encima.
            onPointerDown={movable ? (e) => startDrag(e, appointment) : undefined}
            onContextMenu={movable ? (e) => e.preventDefault() : undefined}
            aria-label={`${clientName}, ${formatTimeRange(appointment.startTime, appointment.endTime)}, ${serviceName}, ${status.label}${appointment.homeVisit ? ", a domicilio" : appointment.isVirtual ? ", virtual" : ""}${toVerify ? ", por verificar" : ""}${confirmation ? `, ${confirmation.label.toLowerCase()}` : ""}${withoutReceipt ? ", sin comprobante" : ""}${insideBlock ? `, dentro del bloqueo «${insideBlock.reason}»` : ""}${professional ? `, con ${professional.displayName}` : ""}`}
            title={insideBlock ? `Dentro del bloqueo «${insideBlock.reason}»` : undefined}
            className={cn(
              "absolute z-[1] overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-left text-xs leading-tight shadow-xs transition-colors outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring",
              status.event,
              movable && "cursor-grab select-none [-webkit-touch-callout:none] active:cursor-grabbing",
              dragging?.appointmentId === appointment.id && "opacity-40",
            )}
            style={{
              top: top + 1,
              height: height - 2,
              left: `calc(${(lane / lanes) * 100}% + 2px)`,
              width: `calc(${100 / lanes}% - 4px)`,
            }}
          >
            <p className="flex items-center gap-1 truncate font-semibold">
              {professional && (
                <ProfessionalDot color={professional.color} className="size-2" />
              )}
              {appointment.homeVisit && <Home className="size-3 shrink-0" aria-hidden />}
              {appointment.isVirtual && <Video className="size-3 shrink-0" aria-hidden />}
              {toVerify && <ShieldQuestion className="size-3 shrink-0" aria-hidden />}
              {confirmation && <UserCheck className="size-3 shrink-0" aria-hidden />}
              {withoutReceipt && <ReceiptText className="size-3 shrink-0" aria-hidden />}
              {insideBlock && <CalendarOff className="size-3 shrink-0" aria-hidden />}
              <span className="truncate">{shortClientName}</span>
            </p>
            {height >= 36 && <p className="truncate opacity-80">{formatTimeRange(appointment.startTime, appointment.endTime)}</p>}
            {height >= 54 && <p className="truncate opacity-70">{serviceName}</p>}
          </button>
        );
      })}

      {dragging?.target?.columnKey === column.key && <DropGhost target={dragging.target} toY={toY} />}

      {day === now.date && now.minutes >= gridStart && now.minutes <= gridEnd && (
        <div className="pointer-events-none absolute inset-x-0 z-[2] h-0.5 bg-ink" style={{ top: toY(now.minutes) }}>
          <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-ink" />
        </div>
      )}
    </div>
  );
}

/** Dónde caería la cita al soltarla: la nueva hora o, en rojo, por qué no se puede. */
function DropGhost({ target, toY }: { target: DropTarget; toY: (minutes: number) => number }) {
  const top = toY(target.start);
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0.5 z-[3] rounded-md border-2 border-dashed px-1.5 py-0.5 text-xs leading-tight font-semibold shadow-md",
        target.problem ? "border-destructive bg-destructive/10 text-destructive" : "border-primary bg-primary/10 text-primary",
      )}
      style={{ top: top + 1, height: Math.max(toY(target.end) - top, MIN_EVENT_HEIGHT) - 2 }}
      role="status"
    >
      <p className="truncate">
        {formatDate(target.date, "EEE d")} · {formatTimeRange(minutesToTime(target.start), minutesToTime(target.end))}
      </p>
      {target.problem && <p className="truncate font-medium">{target.problem}</p>}
    </div>
  );
}
