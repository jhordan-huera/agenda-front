import { CircleCheck, Copy, FileText, Landmark, Undo2 } from "@/components/icons";
import { toast } from "sonner";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { useBusinessId } from "@/features/auth/use-session";
import { meetingUrlPlace, useMultiAgendaAccess } from "@/features/professionals/use-agendas";
import { openPaymentReceipt, useAppointmentReceipts, useSetAppointmentPaid } from "@/hooks/queries/use-appointments";
import { useBusinessNow } from "@/hooks/use-business-now";
import { useErrorToast } from "@/hooks/use-error-toast";
import { APPOINTMENT_PAGE_DAYS } from "@/lib/constants/business";
import { isPaymentConfirmed, PAID_ORIGIN_LABELS } from "@/lib/constants/payment";
import { formatDateTime, formatLongDate } from "@/lib/format";
import { RECEIPT_RETENTION_MONTHS } from "@/lib/validations/payment";
import { isMissingReceipt, paysAtVisit } from "@/lib/payment-reminders";
import { buildPaymentReminderMessage, describeBankAccounts, getWhatsAppUrl } from "@/lib/whatsapp";
import type { Appointment, Business, Client, Professional } from "@/types";
import { isPaymentLinkOpen, paymentLinkOf } from "./appointment-utils";
import { MissingReceiptBadge, PaysAtVisitBadge } from "./receipt-badge";

/**
 * Pago de la cita en su ficha: comprobantes que envió el paciente, "Marcar como pagada" y, si la
 * agenda cobra por transferencia, el enlace de pago para mandárselo. En un negocio con «Pedir el
 * comprobante de pago» (spec 039), en una cita que aún no empezó, la marca «Sin comprobante» y «Recordar
 * el pago por WhatsApp», un recordatorio amable con el enlace (no cuenta en el tope de los emails).
 */
export function AppointmentPayment({
  appointment,
  professional,
  client,
  business,
  serviceName,
}: {
  appointment: Appointment;
  professional: Professional | undefined;
  client: Client | undefined;
  business: Business | null | undefined;
  serviceName: string;
}) {
  const businessId = useBusinessId();
  const receipts = useAppointmentReceipts(appointment);
  const setPaid = useSetAppointmentPaid();
  const showError = useErrorToast();
  const multiAgenda = useMultiAgendaAccess();
  const now = useBusinessNow(business?.timezone);
  if (appointment.price <= 0 && !appointment.receiptAt && !appointment.paidAt) return null;

  // Para el negocio está pagada; para el paciente, sólo si el pago se puso a mano (spec 065): con un pago puesto al
  // completarla sigue viendo las cuentas, y desde aquí se le pueden mandar.
  const paid = Boolean(appointment.paidAt);
  const confirmed = isPaymentConfirmed(appointment);
  const origin = paid ? appointment.paidOrigin : null;
  const bankAccounts = professional?.bankAccounts ?? [];
  const transfers = bankAccounts.length > 0;
  const link = paymentLinkOf(appointment);
  // El enlace deja de abrirse APPOINTMENT_PAGE_DAYS días después de la cita: pasado eso no se ofrece.
  const linkOpen = isPaymentLinkOpen(appointment, now.date);
  // Los datos de todas las cuentas (vale cualquiera) y el enlace para enviar el comprobante.
  const whatsAppUrl =
    client?.phone && business && transfers && !confirmed && linkOpen
      ? getWhatsAppUrl(
          client.phone,
          business.timezone,
          `Hola ${client.name.split(" ")[0]}, para pagar por transferencia tu cita de ${serviceName} del ${formatLongDate(appointment.date)} a las ${appointment.startTime}, ${bankAccounts.length === 1 ? "estos son los datos" : "puedes transferir a cualquiera de estas cuentas"}:\n${describeBankAccounts(bankAccounts)}\n\nCuando transfieras, envíanos el comprobante aquí: ${link}`,
        )
      : null;

  // «Sin comprobante» (spec 039): la misma regla que la agenda y el tablero.
  const missingReceipt = isMissingReceipt(appointment, business, professional, now);
  const reminderUrl =
    missingReceipt && client?.phone && business
      ? getWhatsAppUrl(
          client.phone,
          business.timezone,
          buildPaymentReminderMessage({
            clientName: client.name,
            businessName: business.name,
            serviceName,
            date: appointment.date,
            startTime: appointment.startTime,
            paymentUrl: link,
          }),
        )
      : null;

  const togglePaid = async () => {
    try {
      await setPaid.mutateAsync({ id: appointment.id, paid: !paid });
      toast.success(paid ? "Pago quitado" : "Cita marcada como pagada");
    } catch (error) {
      showError(error);
    }
  };

  /** Un pago puesto al completarla, con el comprobante del paciente: lo confirma y el paciente ve «Pago confirmado». */
  const confirmPayment = async () => {
    try {
      await setPaid.mutateAsync({ id: appointment.id, paid: true });
      toast.success("Pago confirmado", { description: "El paciente ya ve su pago como confirmado." });
    } catch (error) {
      showError(error);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Enlace de pago copiado");
    } catch {
      toast.error("No se pudo copiar el enlace");
    }
  };

  const open = (receiptId: string) => openPaymentReceipt(businessId, receiptId).catch(showError);

  return (
    <section aria-labelledby="payment-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 id="payment-heading" className="text-sm font-semibold text-muted-foreground">
          Pago
        </h3>
        {paid ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-highlight/60 px-2 py-0.5 text-xs font-semibold text-ink">
            <CircleCheck className="size-3.5" aria-hidden /> Pagada
          </span>
        ) : appointment.receiptAt ? (
          <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold">Comprobante por revisar</span>
        ) : missingReceipt ? (
          <MissingReceiptBadge />
        ) : paysAtVisit(appointment) ? (
          <PaysAtVisitBadge appointment={appointment} />
        ) : (
          <span className="text-xs text-muted-foreground">Sin pagar</span>
        )}
      </div>
      {origin && (
        <p className="text-xs text-muted-foreground">
          {PAID_ORIGIN_LABELS[origin]}.{transfers && " Si el paciente paga por transferencia, todavía ve las cuentas."}
        </p>
      )}

      {appointment.receiptAt && (
        <ul className="grid gap-1.5">
          {(receipts.data ?? []).map((receipt) => (
            <li key={receipt.id} className="min-w-0">
              {/* A 390 px la fecha se acorta con «…» en vez de sacar el botón de la ficha. */}
              <Button variant="outline" size="sm" className="w-full min-w-0 justify-start" onClick={() => open(receipt.id)}>
                <FileText /> <span className="shrink-0">Ver comprobante</span>
                <span className="ml-auto min-w-0 truncate text-xs font-normal text-muted-foreground">
                  {formatDateTime(receipt.createdAt, business?.timezone)}
                </span>
              </Button>
            </li>
          ))}
          {receipts.isPending && <li className="text-xs text-muted-foreground">Cargando comprobantes…</li>}
          {receipts.data?.length === 0 && (
            <li className="text-xs text-muted-foreground">
              El comprobante ya se borró: se guardan {RECEIPT_RETENTION_MONTHS} meses después de la cita.
            </li>
          )}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        {origin && appointment.receiptAt && (
          <Button size="sm" disabled={setPaid.isPending} onClick={confirmPayment}>
            <CircleCheck /> Confirmar el pago
          </Button>
        )}
        <Button variant={paid ? "outline" : "default"} size="sm" disabled={setPaid.isPending} onClick={togglePaid}>
          {paid ? <Undo2 /> : <CircleCheck />} {paid ? "Quitar el pago" : "Marcar como pagada"}
        </Button>
        {transfers && !confirmed && linkOpen && (
          <>
            <Button variant="outline" size="sm" onClick={copyLink}>
              <Copy /> Copiar enlace de pago
            </Button>
            {whatsAppUrl && (
              <Button asChild variant="outline" size="sm">
                <a href={whatsAppUrl} target="_blank" rel="noreferrer">
                  <WhatsAppIcon /> Enviar datos de pago
                </a>
              </Button>
            )}
            {reminderUrl && (
              <Button asChild variant="outline" size="sm">
                <a href={reminderUrl} target="_blank" rel="noreferrer">
                  <WhatsAppIcon /> Recordar el pago por WhatsApp
                </a>
              </Button>
            )}
          </>
        )}
      </div>
      {transfers && !confirmed && !linkOpen && (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Landmark className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          El enlace de pago ya no se abre: caduca {APPOINTMENT_PAGE_DAYS} días después de la cita.
        </p>
      )}
      {!transfers && !paid && appointment.price > 0 && (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Landmark className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Para cobrar por transferencia, agrega los datos bancarios en {meetingUrlPlace(multiAgenda)}.
        </p>
      )}
    </section>
  );
}
