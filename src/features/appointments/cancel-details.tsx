import { cancelReasonLabel } from "@/lib/constants/appointment-status";
import { formatDateTime } from "@/lib/format";
import type { AppointmentCancelDetails } from "@/types";

/**
 * El motivo de una cita cancelada en su ficha (spec 058): el motivo, la nota y quién la canceló y cuándo, en la
 * zona del negocio. Una cancelada antes de la spec no tiene `cancelDetails` y no muestra nada.
 */
export function CancelDetails({ details, timezone }: { details: AppointmentCancelDetails; timezone: string }) {
  const reason = cancelReasonLabel(details);
  const byPatient = details.source === "patient";
  const when = formatDateTime(details.at, timezone);
  return (
    <section aria-label="Motivo de la cancelación" className="grid gap-1 rounded-lg border bg-muted/40 p-3 text-sm">
      {reason && (
        <p>
          <span className="text-muted-foreground">{byPatient ? "Motivo del paciente: " : "Motivo: "}</span>
          <span className="font-medium">{reason}</span>
        </p>
      )}
      {details.note && <p className="break-words whitespace-pre-line">{details.note}</p>}
      <p className="text-xs text-muted-foreground">
        {byPatient ? `Cancelada por el paciente desde su email el ${when}` : `Cancelada por ${details.byName} el ${when}`}
      </p>
    </section>
  );
}
