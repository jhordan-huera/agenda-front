import { Check, Landmark } from "@/components/icons";
import { useEffect, useRef, useState } from "react";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { ReceiptUploadButton, TransferAccounts } from "@/features/payments/bank-transfer-card";
import { useUploadReceipt } from "@/hooks/queries/use-public-booking";
import { formatPrice } from "@/lib/format";
import { getReceiptWhatsAppUrl } from "@/lib/whatsapp";
import type { BookingConfirmation, BookingPayment, PublicBusiness } from "@/types";

/** Cómo terminó el paso «Pago»: subió el comprobante, lo deja para después o dijo que lo envió por WhatsApp. */
export type BookingReceipt = "sent" | "later" | "whatsapp";

/** Lo que se ve «Comprobante enviado» antes de pasar a la pantalla final. */
const SENT_PAUSE_MS = 1200;

interface PaymentStepProps {
  confirmation: BookingConfirmation;
  payment: BookingPayment;
  business: PublicBusiness;
  /** Cómo se presentó al reservar (para el mensaje de WhatsApp con el comprobante). */
  clientName: string;
  onFinish: (receipt: BookingReceipt) => void;
}

/**
 * El paso «Pago» (spec 056, pedido del dueño): la cita ya está reservada y el paciente puede enviar el comprobante en
 * el mismo momento. Es opcional: «Lo subo después» lleva a la pantalla final. Las cuentas y el monto son los de la
 * tarjeta de transferencia; la subida, la misma del enlace de pago (un comprobante por cita, confirma que va y avisa
 * al profesional).
 */
export function PaymentStep({ confirmation, payment, business, clientName, onFinish }: PaymentStepProps) {
  const upload = useUploadReceipt(payment.token);
  const [sent, setSent] = useState(false);
  const [usedWhatsApp, setUsedWhatsApp] = useState(false);
  const whatsappUrl = getReceiptWhatsAppUrl(business, { clientName, ...confirmation });
  const amountRows = confirmation.showPrice ? [{ label: "Monto", value: formatPrice(confirmation.price, business.currency) }] : [];

  // Enviado: se lee el check y la página sigue sola a «¡Cita reservada!». La pausa no vuelve a empezar si el flujo
  // se pinta otra vez (por eso `onFinish` va en una referencia).
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  });
  useEffect(() => {
    if (!sent) return;
    const timer = window.setTimeout(() => finish.current("sent"), SENT_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [sent]);

  // Un archivo soltado fuera del recuadro no se abre en la pestaña (se perdería este paso).
  useEffect(() => {
    const keep = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", keep);
    window.addEventListener("drop", keep);
    return () => {
      window.removeEventListener("dragover", keep);
      window.removeEventListener("drop", keep);
    };
  }, []);

  return (
    <div className="space-y-6">
      <section className="min-w-0 rounded-2xl border p-4 sm:p-5" aria-labelledby="payment-accounts-title">
        <h3 id="payment-accounts-title" className="flex items-start gap-2 font-bold">
          <Landmark className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          {payment.bankAccounts.length === 1 ? "Datos para transferir" : "Transfiere a cualquiera de estas cuentas"}
        </h3>
        <TransferAccounts bankAccounts={payment.bankAccounts} amountRows={amountRows} />
      </section>

      {sent ? (
        <div role="status" className="flex items-center gap-3 rounded-2xl bg-accent p-4 text-ink">
          <span aria-hidden className="booking-pop grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-5" strokeWidth={3} />
          </span>
          <p className="min-w-0 text-sm">
            <span className="block text-base font-bold">Comprobante enviado</span>
            El negocio lo revisará y confirmará tu pago.
          </p>
        </div>
      ) : (
        payment.receiptsEnabled && (
          <ReceiptUploadButton upload={upload} variant="area" notifySent={false} onSent={() => setSent(true)} />
        )
      )}

      {!sent && (
        <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-start sm:justify-between">
          {whatsappUrl ? (
            <div className="grid gap-1.5">
              <Button asChild variant="outline" className="h-11 px-5">
                <a href={whatsappUrl} target="_blank" rel="noreferrer" onClick={() => setUsedWhatsApp(true)}>
                  <WhatsAppIcon className="size-4" /> Enviar por WhatsApp
                </a>
              </Button>
              <p className="text-xs text-muted-foreground">Por WhatsApp, adjunta tú la foto del comprobante en el chat.</p>
            </div>
          ) : (
            <span aria-hidden />
          )}
          {usedWhatsApp ? (
            <Button size="lg" className="h-11 px-5" onClick={() => onFinish("whatsapp")}>
              Listo
            </Button>
          ) : payment.receiptsEnabled || whatsappUrl ? (
            <Button variant="ghost" size="lg" className="h-11 px-5" disabled={upload.isPending} onClick={() => onFinish("later")}>
              Lo subo después
            </Button>
          ) : (
            <Button size="lg" className="h-11 px-5" onClick={() => onFinish("later")}>
              Continuar
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
