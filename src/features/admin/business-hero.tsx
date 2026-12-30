import { ExternalLink, LifeBuoy, PauseCircle, PlayCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { formatNumericDate, toZonedDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Business, PlanId } from "@/types";
import { BusinessStatusBadge, PlanBadge } from "./business-badges";
import { BusinessMark } from "./business-mark";

interface BusinessHeroProps {
  business: Business;
  plan: PlanId;
  categoryName: string;
  onManage: () => void;
  onToggleStatus: () => void;
}

/**
 * Los botones sobre el degradado, con el color del texto del degradado (blanco en el claro). Llevan
 * también su `dark:` porque las variantes `outline` trae fondos propios del oscuro.
 */
const HERO_OUTLINE =
  "border-hero-foreground/40 bg-hero-foreground/10 text-hero-foreground hover:bg-hero-foreground/20 hover:text-hero-foreground dark:border-hero-foreground/40 dark:bg-hero-foreground/10 dark:hover:bg-hero-foreground/20";

/**
 * Cabecera de la ficha de un negocio (spec 007): el degradado de la marca del panel, sus datos de un
 * vistazo y las acciones principales. Se acomoda a su propio ancho, no al de la ventana (el menú abierto le quita sitio): los botones van en una
 * fila al lado del nombre, debajo a partes iguales o, en un celular, el principal a lo ancho.
 */
export function BusinessHero({ business, plan, categoryName, onManage, onToggleStatus }: BusinessHeroProps) {
  const suspended = business.status === "suspended";
  return (
    <section className="panel-rise @container relative overflow-hidden rounded-2xl bg-linear-to-br from-hero to-hero-end p-4 text-hero-foreground sm:p-6">
      {/* La cuadrícula es un velo blanco al 7 % sobre el degradado, en los dos modos; el `black` de la máscara sólo dice dónde se ve. */}
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.07)_1px,transparent_1px)] bg-[size:2.5rem_2.5rem] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_75%)]"
      />
      <div className="relative flex flex-col gap-5 @[52rem]:flex-row @[52rem]:items-center @[52rem]:justify-between">
        <div className="flex min-w-0 items-start gap-3.5 sm:gap-4 @[52rem]:items-center">
          <BusinessMark
            name={business.name}
            logoUrl={business.logoUrl}
            className="size-12 rounded-2xl bg-hero-foreground/15 text-lg text-hero-foreground ring-1 ring-hero-foreground/25 sm:size-14"
          />
          <div className="min-w-0">
            <h1 className="text-lg leading-tight font-extrabold tracking-[-0.02em] text-balance wrap-anywhere @[19rem]:text-xl sm:text-2xl @[52rem]:text-[1.75rem]">{business.name}</h1>
            <p className="mt-0.5 text-sm text-hero-foreground/85">
              {categoryName} · <span className="whitespace-nowrap">Alta {formatNumericDate(toZonedDate(business.createdAt))}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <PlanBadge plan={plan} className="ring-hero-foreground/40" />
              <BusinessStatusBadge status={business.status} />
            </div>
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-1 gap-2 @[17rem]:grid-cols-2 @[31rem]:flex @[31rem]:*:flex-auto @[52rem]:*:flex-none">
          <Button size="lg" className="bg-hero-foreground text-hero hover:bg-hero-foreground/90 @[17rem]:@max-[31rem]:col-span-2" onClick={onManage}>
            <LifeBuoy /> Gestionar negocio
          </Button>
          {!suspended && (
            <Button asChild size="lg" variant="outline" className={HERO_OUTLINE}>
              <a href={`/book/${business.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink /> Ver página
              </a>
            </Button>
          )}
          {/* Tranquilo a propósito: el rojo va en la ventana que lo confirma. */}
          <Button size="lg" variant="outline" className={cn(HERO_OUTLINE, suspended && "@[17rem]:@max-[31rem]:col-span-2")} onClick={onToggleStatus}>
            {suspended ? <PlayCircle /> : <PauseCircle />} {suspended ? "Reactivar" : "Suspender"}
          </Button>
        </div>
      </div>
    </section>
  );
}
