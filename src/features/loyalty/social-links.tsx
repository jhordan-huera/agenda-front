import { Facebook, Instagram, Tiktok } from "@/components/icons";
import { socialLinksOf } from "@/lib/constants/loyalty";
import { cn } from "@/lib/utils";
import type { SocialLinks as SocialLinksValue } from "@/types";

/* Las redes de Iconoir, en el trazo de los demás íconos. Siempre de un solo color. */
const NETWORK_ICONS = {
  facebook: <Facebook className="size-5" aria-hidden />,
  instagram: <Instagram className="size-5" aria-hidden />,
  tiktok: <Tiktok className="size-5" aria-hidden />,
} as const;

/**
 * «Síguenos en nuestras redes» (spec 052): sólo las redes que el negocio puso, en la tarjeta del paciente y en la
 * página de reservas. Sin ninguna, no se muestra nada.
 */
export function SocialLinks({
  links,
  businessName,
  className,
  title = "Síguenos en nuestras redes",
}: {
  links: SocialLinksValue | null | undefined;
  businessName: string;
  className?: string;
  /** null: sin título (sólo los íconos). */
  title?: string | null;
}) {
  const networks = socialLinksOf(links);
  if (networks.length === 0) return null;
  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      {title && <p className="text-sm text-muted-foreground">{title}</p>}
      <ul className="flex flex-wrap justify-center gap-3">
        {networks.map((network) => (
          <li key={network.key}>
            <a
              href={network.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${network.label} de ${businessName}`}
              className="flex size-11 items-center justify-center rounded-full border bg-card text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {NETWORK_ICONS[network.key]}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
