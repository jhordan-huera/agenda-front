import { Receipt, ReceiptText, Wallet } from "@/components/icons";
import { isPaymentConfirmed } from "@/lib/constants/payment";
import { paysAtVisit } from "@/lib/payment-reminders";
import { cn } from "@/lib/utils";
import type { Appointment } from "@/types";

/**
 * El paciente envió el comprobante y el pago no está confirmado: hay que revisarlo. Con un pago puesto al completarla
 * (spec 065) también sale, porque el comprobante llega después.
 */
export function ReceiptBadge({ appointment }: { appointment: Pick<Appointment, "receiptAt" | "paidAt" | "paidOrigin"> }) {
  if (!appointment.receiptAt || isPaymentConfirmed(appointment)) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-ink">
      <Receipt className="size-3" aria-hidden /> Comprobante
    </span>
  );
}

/**
 * «Sin comprobante» (spec 039): la cita de un negocio con «Pedir el comprobante de pago» que aún no tiene
 * comprobante ni pago (la regla, en lib/payment-reminders.ts). En gris, con texto y no sólo el icono, también
 * para el lector de pantalla. Quien la pinta decide si aplica.
 */
export function MissingReceiptBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground ring-1 ring-border ring-inset",
        className,
      )}
    >
      <ReceiptText className="size-3" aria-hidden /> Sin comprobante
    </span>
  );
}

/** «Paga en la consulta» (spec 082): lo eligió el paciente en su enlace de pago y ya no recibe recordatorios de esta cita. */
export function PaysAtVisitBadge({ appointment }: { appointment: Parameters<typeof paysAtVisit>[0] }) {
  if (!paysAtVisit(appointment)) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-ink">
      <Wallet className="size-3" aria-hidden /> Paga en la consulta
    </span>
  );
}
