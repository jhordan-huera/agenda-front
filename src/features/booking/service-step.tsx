import { Clock, Users } from "@/components/icons";
import { MODE_ICONS } from "@/features/services/mode-icons";
import { describeServiceModes } from "@/lib/constants/business";
import { formatCurrency, formatDuration, formatPrice, isPriceVisible } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PublicService } from "@/types";
import { ChoiceName } from "./choice-name";
import { peopleLabel } from "./contact";
import { isRedundantDescription } from "./next-free-slot";

interface ServiceStepProps {
  services: PublicService[];
  currency: string;
  selectedId: string | null;
  /** La próxima hora libre de cada servicio, en palabras (null: ninguna dentro de la anticipación). */
  nextFree: ReadonlyMap<string, string | null>;
  onSelect: (service: PublicService) => void;
}

/**
 * Los servicios (spec 055): cada uno con su próxima hora libre. Al elegir uno aparecen el check y el resaltador en
 * el nombre (el de la agenda); el paso siguiente llega solo (booking-flow.tsx).
 */
export function ServiceStep({ services, currency, selectedId, nextFree, onSelect }: ServiceStepProps) {
  return (
    <div role="radiogroup" aria-label="Servicios" className="divide-y overflow-hidden rounded-2xl border">
      {services.map((service) => {
        const selected = service.id === selectedId;
        const showPrice = isPriceVisible(service);
        const ModeIcon = MODE_ICONS[service.modes.find((mode) => mode !== "business") ?? "business"];
        const next = nextFree.get(service.id) ?? null;
        return (
          <button
            key={service.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(service)}
            className={cn(
              "flex w-full items-start justify-between gap-4 bg-background px-4 py-4 text-left transition-colors outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-6 sm:py-5",
              selected && "bg-accent hover:bg-accent",
            )}
          >
            <span className="min-w-0 space-y-1">
              <ChoiceName name={service.name} selected={selected} />
              {service.description && !isRedundantDescription(service.name, service.description) && (
                <span className="line-clamp-2 block text-muted-foreground">{service.description}</span>
              )}
              <span className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4" aria-hidden /> {formatDuration(service.durationMinutes)}
                </span>
                {peopleLabel(service) && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <Users className="size-4" aria-hidden /> {peopleLabel(service)}
                  </span>
                )}
                {(service.modes.length > 1 || service.modes[0] !== "business") && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <ModeIcon className="size-4" aria-hidden />
                    {describeServiceModes(service.modes)}
                    {service.modes.includes("home") &&
                      service.homeVisitFee > 0 &&
                      showPrice &&
                      ` (${service.modes.length > 1 ? "a domicilio " : ""}+${formatCurrency(service.homeVisitFee, currency)})`}
                  </span>
                )}
              </span>
              <span className={cn("flex items-center gap-2.5 pt-1.5 text-sm font-semibold", next ? "text-ink" : "text-muted-foreground")}>
                <span
                  aria-hidden
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    next ? "bg-primary shadow-[0_0_0_4px_var(--highlight)]" : "bg-muted-foreground/50",
                  )}
                />
                {next ?? "Sin horas libres por ahora"}
              </span>
            </span>
            {showPrice && (
              <span className="shrink-0 text-xl font-extrabold tracking-[-0.02em] tabular-nums">
                {formatPrice(service.price, currency)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
