import { MapPin, Phone } from "@/components/icons";
import { UserAvatar } from "@/components/shared/user-avatar";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { getPlaceMapsUrl } from "@/lib/maps";
import { getBusinessWhatsAppUrl } from "@/lib/whatsapp";
import type { PublicBusiness, PublicProfessional } from "@/types";

/**
 * Los botones redondos de la franja (dirección y teléfono). El fondo oscurece el color del negocio, no lo aclara: el
 * texto de la franja siempre es claro y así no baja de 4,5:1 (PageSpeed, 2026-12-15).
 */
const CHIP =
  "inline-flex min-h-10 max-w-full items-center gap-2 rounded-full bg-black/15 px-4 py-1.5 text-sm transition-colors outline-none hover:bg-black/25 focus-visible:ring-3 focus-visible:ring-hero-foreground/60";

/**
 * La cabecera de la página de reservas, «Cabecera de marca» (spec 055): una franja ancha del color del negocio
 * (`--hero`, que en el oscuro es un tono oscuro del mismo color, con el texto claro a 4,5:1). La tarjeta de la
 * reserva y «Tu reserva» quedan montadas sobre su borde inferior (booking-page.tsx). Con varias agendas, los nombres
 * de los profesionales (o cuántos son, si son muchos). El botón de WhatsApp es el mismo par de colores al revés: claro
 * en los dos modos y con el mismo contraste.
 */
export function BookingHeader({ business, professionals }: { business: PublicBusiness; professionals: PublicProfessional[] }) {
  const [professional] = professionals;
  const whatsAppUrl = getBusinessWhatsAppUrl(business);

  return (
    <header className="bg-hero text-hero-foreground">
      {/* relative z-10: los datos del negocio van delante de la nieve, que cae sobre el color de la franja. */}
      <div className="relative z-10 mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-8 pb-28 sm:flex-row sm:items-end sm:justify-between sm:pt-12 sm:pb-36">
        {/* En el móvil el logo va encima del nombre: así el texto usa todo el ancho. */}
        <div className="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:gap-6">
          {business.logoUrl && (
            // Entero (sin recortar): misma altura y el ancho que pida su forma, cuadrado o alargado. Sobre
            // su placa blanca a propósito, también en el oscuro: un logo oscuro con fondo transparente no
            // desaparece (spec 019).
            <img
              src={business.logoUrl}
              alt={`Logo de ${business.name}`}
              className="h-16 w-auto max-w-48 shrink-0 rounded-2xl bg-white object-contain p-1.5 sm:h-24 sm:max-w-64"
            />
          )}
          <div className="min-w-0">
            <h1 className="text-3xl leading-[1.05] font-extrabold tracking-[-0.035em] text-balance [overflow-wrap:anywhere] sm:text-[2.75rem]">
              {business.name}
            </h1>
            {professionals.length === 1 ? (
              <p className="mt-3 flex items-center gap-2.5 font-semibold">
                <UserAvatar name={professional.displayName} src={professional.avatarUrl} className="after:border-transparent" />
                <span className="min-w-0">
                  {professional.displayName}
                  {professional.title && <span className="font-normal">, {professional.title}</span>}
                </span>
              </p>
            ) : (
              professional && (
                <p className="mt-3 flex items-center gap-3 font-semibold">
                  <span className="flex shrink-0 -space-x-2" aria-hidden>
                    {professionals.slice(0, 3).map((p) => (
                      <UserAvatar
                        key={p.id}
                        name={p.displayName}
                        src={p.avatarUrl}
                        className="ring-2 ring-hero after:border-transparent"
                      />
                    ))}
                  </span>
                  <span className="min-w-0">
                    {professionals.length <= 3
                      ? professionals.map((p) => p.displayName).join(" · ")
                      : `${professionals.length} profesionales`}
                  </span>
                </p>
              )
            )}
            {business.description && (
              <p className="mt-3 max-w-2xl leading-relaxed">{business.description}</p>
            )}
            {(business.address || business.phone) && (
              <p className="mt-5 flex flex-wrap gap-2">
                {business.address && (
                  <a href={getPlaceMapsUrl(business)} target="_blank" rel="noreferrer" title="Ver en Google Maps" className={CHIP}>
                    <MapPin className="size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{business.address}</span>
                  </a>
                )}
                {business.phone && (
                  <a href={`tel:${business.phone}`} className={`${CHIP} tabular-nums`}>
                    <Phone className="size-4 shrink-0" aria-hidden /> {business.phone}
                  </a>
                )}
              </p>
            )}
          </div>
        </div>
        {whatsAppUrl && (
          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 shrink-0 items-center gap-2.5 self-start rounded-xl bg-hero-foreground px-5 font-bold whitespace-nowrap text-hero transition-transform outline-none focus-visible:ring-3 focus-visible:ring-hero-foreground/60 active:scale-[0.97] sm:self-end"
          >
            <WhatsAppIcon className="size-5 shrink-0" /> Escríbenos por WhatsApp
          </a>
        )}
      </div>
    </header>
  );
}
