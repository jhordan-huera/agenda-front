import { StatusBadge } from "@/components/shared/status-badge";
import { VerifyBadge } from "@/components/shared/verify-badge";
import { useLookups } from "@/hooks/queries/use-lookups";
import { cancelReasonLabel } from "@/lib/constants/appointment-status";
import { capitalize, formatShortDate } from "@/lib/format";
import type { Appointment } from "@/types";
import { clientsToVerify } from "./appointment-utils";
import { ReceiptBadge } from "./receipt-badge";

interface AppointmentListItemProps {
  appointment: Appointment;
  title: string;
  subtitle: string;
  showDate?: boolean;
  onClick: (appointment: Appointment) => void;
}

/** Fila compacta de cita (hora, título y estado) para listas. Una cancelada, con su motivo (spec 058). */
export function AppointmentListItem({ appointment, title, subtitle, showDate, onClick }: AppointmentListItemProps) {
  const { clientsById } = useLookups();
  const toVerify = clientsToVerify(clientsById, appointment).length > 0;
  const reason = appointment.status === "cancelled" ? cancelReasonLabel(appointment.cancelDetails ?? null) : null;
  return (
    <li>
      <button
        type="button"
        onClick={() => onClick(appointment)}
        className="flex w-full items-center gap-4 rounded-lg px-3 py-2.5 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div className="w-16 shrink-0">
          <p className="text-lg leading-tight font-bold text-ink tabular-nums">{appointment.startTime}</p>
          {showDate && (
            <p className="text-xs text-muted-foreground">{capitalize(formatShortDate(appointment.date))}</p>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {/* En el móvil el título puede ocupar dos líneas (con el estado al lado, una sola lo cortaba). */}
          <p className="font-semibold max-sm:line-clamp-2 sm:truncate">{title}</p>
          <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
          {reason && <p className="text-xs break-words text-muted-foreground">Motivo: {reason}</p>}
          {/* En el móvil, las marcas bajo el título: con el comprobante y el estado al lado, el título se cortaba. */}
          {toVerify && <VerifyBadge className="mt-1 max-sm:hidden" />}
          <span className="mt-1.5 flex flex-wrap gap-1.5 sm:hidden">
            <StatusBadge status={appointment.status} />
            <ReceiptBadge appointment={appointment} />
            {toVerify && <VerifyBadge />}
          </span>
        </div>
        <span className="flex items-center gap-2 max-sm:hidden">
          <ReceiptBadge appointment={appointment} />
          <StatusBadge status={appointment.status} />
        </span>
      </button>
    </li>
  );
}
