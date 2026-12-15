import { Home, Video } from "@/components/icons";
import { getListPrice } from "@/features/appointments/appointment-utils";
import { capitalize, formatCurrency, formatDuration, formatLongDate, formatPrice, formatTimeRange, isPriceVisible } from "@/lib/format";
import { addMinutesToTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { ISODate, PublicBusiness, PublicProfessional, PublicService, ServiceMode } from "@/types";
import { peopleLabel } from "./contact";
import { TimezoneNote } from "./timezone-note";

interface BookingSummaryProps {
  business: PublicBusiness;
  /** null: "el primero disponible" (aún no se sabe quién). */
  professional: PublicProfessional | null;
  service?: PublicService;
  date: ISODate | null;
  time: string | null;
  /** Dónde será la cita (null: aún por elegir). A domicilio se suma el recargo. */
  place: ServiceMode | null;
  /** La próxima hora libre del negocio, para seguir una frase («hoy a las 17:30»); null si no hay ninguna. */
  nextFree: string | null;
}

/**
 * «Tu reserva» como el talón de una cita (spec 055): se va llenando a medida que se elige y cada dato nuevo aparece
 * como si se imprimiera. Con precio, el total queda debajo de la línea de corte, entre las dos muescas
 * (`.booking-ticket`, con el alto de `--cut`). Vacío, invita a empezar con la próxima hora libre del negocio.
 */
export function BookingSummary({ business, professional, service, date, time, place, nextFree }: BookingSummaryProps) {
  const showPrice = service ? isPriceVisible(service) : false;
  const atHome = place === "home";
  return (
    // La sombra va en un filtro del contenedor: la máscara de las muescas recortaría una sombra normal.
    <div className="booking-rise-late drop-shadow-[0_18px_28px_color-mix(in_oklch,var(--primary)_16%,transparent)]">
      <div className={cn("min-w-0 rounded-3xl bg-background [overflow-wrap:anywhere]", showPrice && "booking-ticket")}>
        <div className="p-6">
          <h2 className="font-extrabold">Tu reserva</h2>
          {!service ? (
            <p className="mt-2 text-muted-foreground">
              Elige un servicio para empezar.
              {nextFree && (
                <>
                  {" "}
                  La próxima hora libre es <span className="font-semibold text-ink">{nextFree}</span>.
                </>
              )}
            </p>
          ) : (
            <dl className="mt-3 space-y-4">
              <div key={service.id} className="booking-print">
                <dt className="sr-only">Servicio</dt>
                <dd className="font-semibold">{service.name}</dd>
                <dd className="text-sm text-muted-foreground">
                  {formatDuration(service.durationMinutes)} con {professional?.displayName ?? "el primer profesional disponible"}
                </dd>
                {peopleLabel(service) && <dd className="text-sm font-semibold text-ink">{peopleLabel(service)}</dd>}
              </div>
              <div>
                <dt className="sr-only">Fecha y hora</dt>
                <dd key={date ?? "sin-fecha"} className="booking-print text-sm text-muted-foreground">
                  {date ? capitalize(formatLongDate(date)) : "Fecha por elegir"}
                </dd>
                {date && time ? (
                  <>
                    <dd
                      key={`${date} ${time}`}
                      className="booking-print text-[1.75rem] leading-tight font-extrabold tracking-[-0.04em] text-ink tabular-nums"
                    >
                      {formatTimeRange(time, addMinutesToTime(time, service.durationMinutes))}
                    </dd>
                    <TimezoneNote as="dd" timezone={business.timezone} date={date} time={time} className="mt-1" />
                  </>
                ) : (
                  date && <dd className="text-muted-foreground">Hora por elegir</dd>
                )}
              </div>
              {atHome && (
                <div className="flex items-start gap-2">
                  <dt>
                    <Home className="mt-0.5 size-4 text-ink" aria-label="Lugar" />
                  </dt>
                  <dd>
                    A domicilio
                    {service.homeVisitFee > 0 && showPrice && (
                      <span className="block text-sm text-muted-foreground">
                        Incluye {formatCurrency(service.homeVisitFee, business.currency)} por la visita
                      </span>
                    )}
                  </dd>
                </div>
              )}
              {place === "virtual" && (
                <div className="flex items-start gap-2">
                  <dt>
                    <Video className="mt-0.5 size-4 text-ink" aria-label="Lugar" />
                  </dt>
                  <dd>Virtual, por videollamada</dd>
                </div>
              )}
            </dl>
          )}
        </div>
        {service && showPrice && (
          // Del alto de --cut (4,5rem): las muescas quedan justo en la línea de corte.
          <dl className="flex h-18 items-center justify-between gap-4 border-t-2 border-dashed px-6">
            <dt className="text-muted-foreground">Total</dt>
            <dd key={`${service.id} ${atHome}`} className="booking-print text-xl font-extrabold tabular-nums">
              {formatPrice(getListPrice(service, atHome), business.currency)}
            </dd>
          </dl>
        )}
      </div>
    </div>
  );
}
