import { Check } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * El nombre de un servicio o un profesional en su lista. El elegido lleva un check que aparece con un pequeño rebote
 * y el resaltador de la agenda (spec 055).
 */
export function ChoiceName({ name, selected }: { name: string; selected: boolean }) {
  return (
    <span className="flex items-center gap-2.5 text-lg font-bold">
      {selected && (
        <span className="booking-pop grid size-5.5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-3.5" strokeWidth={3.2} aria-hidden />
        </span>
      )}
      <span className={cn("min-w-0", selected && "marker marker-sweep")}>{name}</span>
    </span>
  );
}
