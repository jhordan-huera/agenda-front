import { CalendarPlus, Home, Video } from "@/components/icons";
import { StatusBadge } from "@/components/shared/status-badge";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { ClientConfirmedBadge } from "@/features/appointments/client-confirmed-badge";
import { Button } from "@/components/ui/button";
import { capitalize, formatDate, formatDuration, formatLongDate, joinNames } from "@/lib/format";
import { timeToMinutes, type ZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import type { Appointment, Business, Client } from "@/types";
import { untilLabel } from "./day-plan";

interface NextUpProps {
  appointment: Appointment | null;
  /** Los pacientes de la cita (con varios pacientes, todos; el principal primero). */
  clients: Client[];
  serviceName: string;
  business: Business | undefined;
  now: ZonedNow;
  onOpen: (appointment: Appointment) => void;
  onCreate: () => void;
  className?: string;
}

/**
 * El botón principal sobre la tarjeta de color: del color del texto del degradado, para que destaque (en el
 * claro, blanco con el principal; en el oscuro, claro con el degradado oscuro: 4,5:1 por la paleta).
 */
const LIGHT_BUTTON = "bg-hero-foreground text-hero hover:bg-hero-foreground/90";

/**
 * La tarjeta destacada: un degradado del color de la marca al tono de su resaltado (con los colores de cada
 * negocio). Con los tokens del degradado (spec 019): en el claro son el principal y el texto de las insignias
 * (--lilac-ink); en el oscuro, más oscuros.
 */
const FEATURED_CARD =
  "rounded-2xl bg-[linear-gradient(135deg,var(--hero),color-mix(in_oklch,var(--hero)_40%,var(--hero-end)))] text-hero-foreground shadow-[0_16px_32px_-18px_color-mix(in_oklch,var(--hero)_70%,transparent)]";

/**
 * Lo primero de Inicio (specs 082 y 083): quién sigue y a qué hora, en la tarjeta destacada. La hora va grande; al
 * lado, lo necesario para atenderla (ver la cita o escribir al cliente por WhatsApp).
 */
export function NextUp({ appointment, clients, serviceName, business, now, onOpen, onCreate, className }: NextUpProps) {
  if (!appointment) {
    return (
      <section className={cn("flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5", FEATURED_CARD, className)}>
        <div>
          <h3 className="text-xl font-bold text-hero-foreground">No tienes citas próximas</h3>
          <p className="mt-1 text-hero-foreground/80">Agenda una cita o comparte tu página de reservas para que te reserven.</p>
        </div>
        <Button size="lg" className={LIGHT_BUTTON} onClick={onCreate}>
          <CalendarPlus /> Nueva cita
        </Button>
      </section>
    );
  }

  const today = appointment.date === now.date;
  const started = today && timeToMinutes(appointment.startTime) <= now.minutes;
  const when = untilLabel(appointment, now) || capitalize(formatDate(appointment.date, "EEEE d 'de' MMMM"));
  const minutes = timeToMinutes(appointment.endTime) - timeToMinutes(appointment.startTime);
  // Un botón de WhatsApp por paciente con teléfono (en una sesión de pareja, uno para cada uno).
  const whatsApp = business
    ? clients.flatMap((client) => {
        const url = client.phone
          ? getWhatsAppUrl(
              client.phone,
              business.timezone,
              `Hola ${client.name.split(" ")[0]}, te escribimos de ${business.name} sobre tu cita de ${serviceName} ${today ? "de hoy" : `del ${formatLongDate(appointment.date)}`} a las ${appointment.startTime}.`,
            )
          : null;
        return url ? [{ client, url }] : [];
      })
    : [];

  const pill = "rounded-full bg-hero-foreground/15 px-2.5 py-0.5 text-sm font-semibold text-hero-foreground";

  return (
    <section aria-labelledby="next-up-heading" className={cn("@container p-4 sm:p-5", FEATURED_CARD, className)}>
      <div className="grid gap-3 @[32rem]:grid-cols-[auto_minmax(0,1fr)] @[32rem]:items-center @[32rem]:gap-6">
        <div className="flex flex-wrap items-center justify-between gap-2 @[32rem]:block">
          <h3 id="next-up-heading" className="text-sm font-semibold text-hero-foreground/85">
            {started ? "Ahora mismo" : "Tu siguiente cita"}
          </h3>
          {/* Con poco ancho, la hora va al lado del nombre. */}
          <p className="mt-1.5 hidden text-5xl leading-none font-extrabold tracking-[-0.03em] tabular-nums @[32rem]:block">{appointment.startTime}</p>
          <p className={cn("inline-flex @[32rem]:mt-2.5", pill)}>{when}</p>
        </div>

        <div className="min-w-0 @[32rem]:border-l @[32rem]:border-hero-foreground/20 @[32rem]:pl-6">
          <div className="flex items-center gap-x-3.5 gap-y-2 @max-[16rem]:flex-wrap">
            <p className="text-[2.125rem] leading-none font-extrabold tracking-[-0.04em] tabular-nums @[32rem]:hidden">{appointment.startTime}</p>
            <div className="min-w-0">
              <p className="text-lg leading-tight font-bold tracking-[-0.01em] text-hero-foreground wrap-anywhere @[32rem]:text-xl">
                {clients.length > 0 ? joinNames(clients.map((client) => client.name)) : "Cliente"}
              </p>
              <p className="mt-0.5 text-sm text-hero-foreground/80">
                {serviceName}, {formatDuration(minutes)}, hasta las {appointment.endTime}
              </p>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {/* En el oscuro, su fondo translúcido no se leería sobre el degradado: va sobre el de las tarjetas. */}
            <StatusBadge status={appointment.status} className="dark:bg-card" />
            {/* Sobre la tarjeta de color, del color del texto como el resto. */}
            <ClientConfirmedBadge appointment={appointment} short className="bg-hero-foreground/15 text-sm font-semibold text-hero-foreground" />
            {appointment.homeVisit && (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-hero-foreground">
                <Home className="size-4" aria-hidden /> A domicilio
              </span>
            )}
            {appointment.isVirtual && (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-hero-foreground">
                <Video className="size-4" aria-hidden /> Virtual
              </span>
            )}
            {appointment.source === "booking_page" && <span className="text-sm text-hero-foreground/75">Reserva online</span>}
          </div>
          <div className="mt-3.5 flex flex-wrap gap-2 @max-[32rem]:*:grow">
            <Button size="lg" className={LIGHT_BUTTON} onClick={() => onOpen(appointment)}>
              Ver cita
            </Button>
            {whatsApp.map(({ client, url }) => (
              <Button
                key={client.id}
                asChild
                size="lg"
                variant="outline"
                // Las clases dark: pisan las del botón outline en el oscuro (dark:bg-input/30…).
                className="border-hero-foreground/25 bg-hero-foreground/10 text-hero-foreground hover:bg-hero-foreground/20 hover:text-hero-foreground dark:border-hero-foreground/25 dark:bg-hero-foreground/10 dark:hover:bg-hero-foreground/20"
              >
                <a href={url} target="_blank" rel="noreferrer" aria-label={`Escribir a ${client.name} por WhatsApp`}>
                  <WhatsAppIcon className="text-current" /> {whatsApp.length > 1 ? client.name.split(" ")[0] : "WhatsApp"}
                </a>
              </Button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
