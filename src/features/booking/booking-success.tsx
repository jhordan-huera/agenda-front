import { Landmark, Mail, Navigation, Video } from "lucide-react";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { capitalize, formatLongDate, formatPrice, joinNames } from "@/lib/format";
import { BankTransferCard } from "@/features/payments/bank-transfer-card";
import { describeHomeVisit, getDirectionsUrl, hasMapPoint } from "@/lib/maps";
import { cn } from "@/lib/utils";
import { getBusinessWhatsAppUrl, getReceiptWhatsAppUrl } from "@/lib/whatsapp";
import type { BookingConfirmation, PublicBusiness } from "@/types";
import { TimezoneNote } from "./timezone-note";

interface BookingSuccessProps {
  confirmation: BookingConfirmation;
  business: PublicBusiness;
  /** Cómo se presentó al reservar (para el mensaje de WhatsApp con el comprobante). */
  clientName: string;
  /** Las otras personas de una sesión en pareja o en familia, como las escribió (vacío: individual). */
  otherNames?: string[];
  onBookAnother: () => void;
}

/**
 * La cita queda apuntada: arriba, un check del color del negocio que se dibuja (spec 055), y la cita en un talón con
 * la hora marcada con el resaltador; con precio, el precio va debajo de la línea de corte. Si la agenda cobra por
 * transferencia, al lado (debajo en el móvil) van sus cuentas (todas, una debajo de otra) y el envío del
 * comprobante.
 */
export function BookingSuccess({ confirmation, business, clientName, otherNames = [], onBookAnother }: BookingSuccessProps) {
  const currency = business.currency;
  // En el local: dirección y botón "Cómo llegar" (al punto exacto si el negocio lo marcó).
  const atBusiness =
    !confirmation.homeVisit && !confirmation.isVirtual && (Boolean(business.address) || hasMapPoint(business));
  const rows = [
    ...(otherNames.length > 0 ? [{ label: "Sesión para", value: joinNames([clientName, ...otherNames]) }] : []),
    { label: "Servicio", value: confirmation.serviceName },
    { label: "Profesional", value: confirmation.professionalName },
    ...(confirmation.homeVisit ? [{ label: "A domicilio", value: describeHomeVisit(confirmation.homeVisit) }] : []),
    ...(confirmation.isVirtual
      ? [{ label: "Lugar", value: confirmation.meetingUrl ? "Videollamada" : "Videollamada (te enviaremos el enlace)" }]
      : []),
    ...(atBusiness && business.address ? [{ label: "Lugar", value: business.address }] : []),
  ];

  const { payment } = confirmation;

  return (
    // Con pago por transferencia, en pantallas anchas los datos van a la derecha, a la misma altura.
    <div className={cn("mx-auto grid grid-cols-1 gap-4", payment ? "max-w-5xl items-start lg:grid-cols-2" : "max-w-xl")}>
      <div
        className="booking-rise min-w-0 rounded-3xl bg-background p-6 shadow-[0_1px_2px_rgb(28_25_23/0.06),0_30px_60px_-30px_color-mix(in_oklch,var(--primary)_45%,transparent)] sm:p-9"
        role="status"
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-14 text-primary"
          aria-hidden
        >
          <circle cx="32" cy="32" r="29" strokeWidth="3.5" transform="rotate(-90 32 32)" className="booking-draw-circle" />
          <path d="M20 33l8 8 16-17" strokeWidth="4" className="booking-draw-check" />
        </svg>
        <h2 className="mt-5 text-3xl font-extrabold tracking-[-0.03em]">¡Cita reservada correctamente!</h2>
        <p className="mt-2 text-muted-foreground">
          Queda pendiente hasta que {confirmation.professionalName} la confirme.
        </p>

        {/* La cita, como un talón: con precio, el precio queda debajo de la línea de corte, entre las muescas. */}
        <div className={cn("mt-7 rounded-2xl bg-muted", confirmation.showPrice && "booking-ticket")}>
          <div className="p-5 sm:p-6">
            <p className="text-lg">{capitalize(formatLongDate(confirmation.date))}</p>
            <p className="mt-1 text-5xl leading-none font-extrabold tracking-[-0.02em] text-ink tabular-nums">
              <span className="marker marker-sweep [--marker-delay:0.9s]">{confirmation.startTime}</span>
              <span className="ml-3 text-2xl font-bold tracking-normal text-muted-foreground">
                hasta las {confirmation.endTime}
              </span>
            </p>
            <TimezoneNote
              timezone={business.timezone}
              date={confirmation.date}
              time={confirmation.startTime}
              className="mt-3 text-sm"
            />

            <dl className="mt-5 divide-y border-t">
              {rows.map((row) => (
                <div key={row.label} className="flex justify-between gap-4 py-3">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="min-w-0 text-right font-semibold [overflow-wrap:anywhere]">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {confirmation.showPrice && (
            <dl className="flex h-18 items-center justify-between gap-4 border-t-2 border-dashed px-5 sm:px-6">
              <dt className="text-muted-foreground">Precio</dt>
              <dd className="text-xl font-extrabold tabular-nums">{formatPrice(confirmation.price, currency)}</dd>
            </dl>
          )}
        </div>

        {confirmation.emailSent && (
          <p className="mt-5 flex items-start gap-2 text-sm text-muted-foreground">
            <Mail className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {/* Sin email: la confirmación fue al de su ficha, que no es el que escribió (no se muestra). */}
              Te enviamos un email de confirmación {confirmation.clientEmail ? `a ${confirmation.clientEmail}` : "al email que tiene registrado el negocio"}
              {otherNames.length > 0 && ". Cada persona de la sesión recibe el suyo"}
            </span>
          </p>
        )}

        {/* La misma reserva otra vez: los datos para pagar no se repiten aquí, ya le llegaron por email. */}
        {confirmation.paymentByEmail && <PaymentByEmail business={business} emailSent={confirmation.emailSent} />}

        <div className="mt-7 flex flex-col gap-2 sm:flex-row">
          {confirmation.meetingUrl && (
            <Button asChild size="lg" className="h-11 px-5">
              <a href={confirmation.meetingUrl} target="_blank" rel="noreferrer">
                <Video /> Enlace de la videollamada
              </a>
            </Button>
          )}
          {atBusiness && (
            <Button asChild size="lg" className="h-11 px-5">
              <a href={getDirectionsUrl(business)} target="_blank" rel="noreferrer">
                <Navigation /> Cómo llegar
              </a>
            </Button>
          )}
          <Button variant="outline" size="lg" className="h-11 px-5" onClick={onBookAnother}>
            Reservar otra cita
          </Button>
        </div>
      </div>
      {payment && (
        <BankTransferCard
          bankAccounts={payment.bankAccounts}
          amount={confirmation.showPrice ? confirmation.price : null}
          currency={currency}
          token={payment.token}
          receiptsEnabled={payment.receiptsEnabled}
          whatsappUrl={getReceiptWhatsAppUrl(business, { clientName, ...confirmation })}
        />
      )}
    </div>
  );
}

/** Reintento de una reserva con pago por transferencia: se le pide mirar su email (o escribir al negocio). */
function PaymentByEmail({ business, emailSent }: { business: PublicBusiness; emailSent: boolean }) {
  const whatsappUrl = emailSent ? null : getBusinessWhatsAppUrl(business);
  return (
    <div className="mt-5 flex items-start gap-3 rounded-xl bg-muted px-4 py-3 text-sm">
      <Landmark className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <p className="font-semibold">{emailSent ? "Revisa tu email para pagar" : "Para pagar, escríbele al negocio"}</p>
        <p className="text-muted-foreground">
          {emailSent
            ? "Ahí tienes los datos para la transferencia y el enlace para enviar el comprobante."
            : `${business.name} te dará los datos para la transferencia.`}
        </p>
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1.5 inline-flex items-center gap-1.5 font-semibold text-ink underline underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <WhatsAppIcon className="size-4" /> Escribir por WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
