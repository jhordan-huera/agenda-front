import { cn } from "@/lib/utils";

/** La tarjeta grande de una página (specs 080 y 081), sobre el degradado de la paleta del panel. */
export const HERO_CARD = "panel-rise flex min-w-0 flex-col rounded-2xl bg-linear-to-br from-hero to-[color-mix(in_oklab,var(--hero),black_24%)] p-4 text-hero-foreground sm:p-5";

/** Qué cifra mirar en la tarjeta grande. */
export function HeroSwitch<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; short: string; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-hero-foreground/12 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          aria-label={option.label}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-full px-2 py-1 text-xs @xs:px-3 font-medium outline-none hover:bg-hero-foreground/15 focus-visible:ring-3 focus-visible:ring-hero-foreground/60",
            value === option.value && "bg-hero-foreground font-semibold text-hero hover:bg-hero-foreground",
          )}
        >
          {option.short}
        </button>
      ))}
    </div>
  );
}
