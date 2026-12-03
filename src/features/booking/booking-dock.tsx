import { Button } from "@/components/ui/button";

interface BookingDockProps {
  /** Lo elegido: el servicio (o el profesional). */
  title: string;
  /** Debajo: la fecha y la hora, el precio o lo que falta por elegir. */
  detail: string | null;
  actionLabel: string;
  disabled?: boolean;
  onAction: () => void;
}

/**
 * La barra fija de abajo en el celular (spec 055): lo elegido y el botón para seguir, siempre a mano. Sólo debajo
 * de `lg`, donde «Tu reserva» queda al final de la página; la página deja abajo su espacio (booking.css) para
 * que no tape nada.
 */
export function BookingDock({ title, detail, actionLabel, disabled = false, onAction }: BookingDockProps) {
  return (
    <div className="booking-dock booking-dock-up fixed inset-x-0 bottom-0 z-40 border-t bg-background shadow-[0_-12px_32px_-20px_color-mix(in_oklch,var(--primary)_40%,transparent)] lg:hidden">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{title}</p>
          {detail && <p className="truncate text-sm text-muted-foreground tabular-nums">{detail}</p>}
        </div>
        <Button size="lg" className="h-12 shrink-0 rounded-xl px-5 active:scale-[0.97]" disabled={disabled} onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    </div>
  );
}
