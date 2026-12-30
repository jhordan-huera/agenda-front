import { Check, Copy, ExternalLink } from "@/components/icons";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { useShareBooking } from "@/features/booking-link/use-share-booking";
import { cn } from "@/lib/utils";

/** «Tu página de reservas» en Inicio: el enlace, para mandarlo por WhatsApp, copiarlo o abrirlo. */
export function BookingLinkCard({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const { url, whatsAppUrl, copied, copy, markShared } = useShareBooking({ slug, name });

  return (
    <section aria-labelledby="booking-link-heading" className={cn("rounded-2xl bg-accent p-4 sm:p-5", className)}>
      <h2 id="booking-link-heading" className="text-base font-bold tracking-[-0.01em]">
        Tu página de reservas
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Compártela por WhatsApp para que tus clientes reserven solos.</p>
      <p className="mt-3 rounded-xl bg-card px-3 py-2.5 text-sm font-semibold text-ink wrap-anywhere shadow-[0_1px_2px_rgb(16_24_40/0.05)]">
        {url.replace(/^https?:\/\//, "")}
      </p>
      <Button asChild className="mt-3 w-full">
        <a href={whatsAppUrl} target="_blank" rel="noreferrer" onClick={markShared}>
          <WhatsAppIcon className="text-current" /> Compartir por WhatsApp
        </a>
      </Button>
      <div className="mt-2 flex gap-2">
        <Button variant="outline" className="flex-1 bg-card" onClick={copy}>
          {copied ? <Check /> : <Copy />} {copied ? "Copiado" : "Copiar"}
        </Button>
        <Button asChild variant="outline" className="flex-1 bg-card">
          <a href={url} target="_blank" rel="noreferrer">
            <ExternalLink /> Abrir
          </a>
        </Button>
      </div>
    </section>
  );
}
