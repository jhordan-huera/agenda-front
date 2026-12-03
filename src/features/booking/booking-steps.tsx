import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type BookingStep = "service" | "professional" | "datetime" | "details" | "confirm";

const STEP_LABELS: Record<BookingStep, string> = {
  service: "Servicio",
  professional: "Profesional",
  datetime: "Fecha y hora",
  details: "Tus datos",
  confirm: "Confirmar",
};

/**
 * Los pasos de la reserva como círculos numerados unidos por una línea (spec 055, pedido del dueño: «que se van
 * pintando cuando se pase»). Al avanzar, primero se llena la línea hacia el paso siguiente y después se pinta su
 * círculo (booking.css). El actual va pintado y con un aro; el hecho, pintado con un check, se toca para volver; el
 * que falta, en blanco. En el móvil sólo se ve el nombre del actual (los demás lo dicen a los lectores de pantalla).
 */
export function BookingSteps({
  steps,
  current,
  onStepClick,
}: {
  /** Los pasos de esta reserva ("Profesional" sólo con varias agendas). */
  steps: BookingStep[];
  current: BookingStep;
  onStepClick: (step: BookingStep) => void;
}) {
  const currentIndex = steps.indexOf(current);

  return (
    <ol className={cn("grid", steps.length === 5 ? "grid-cols-5" : "grid-cols-4")}>
      {steps.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        const label = STEP_LABELS[step];
        return (
          <li key={step} className="relative min-w-0">
            {index < steps.length - 1 && (
              <span
                aria-hidden
                className="absolute top-[15px] right-[calc(-50%+1.25rem)] left-[calc(50%+1.25rem)] h-[3px] overflow-hidden rounded-full bg-border sm:top-[17px] sm:right-[calc(-50%+1.5rem)] sm:left-[calc(50%+1.5rem)]"
              >
                <span className="booking-step-line block size-full bg-primary" style={{ transform: `scaleX(${done ? 1 : 0})` }} />
              </span>
            )}
            <button
              type="button"
              disabled={!done}
              onClick={() => onStepClick(step)}
              aria-current={active ? "step" : undefined}
              aria-label={`Paso ${index + 1}: ${label}${done ? " (hecho)" : ""}`}
              className="group flex w-full flex-col items-center gap-2 rounded-lg pb-1 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default"
            >
              <span
                aria-hidden
                className={cn(
                  "booking-step-dot grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-bold tabular-nums sm:size-9",
                  active && "border-primary bg-primary text-primary-foreground shadow-[0_0_0_5px_var(--highlight)]",
                  done && "border-primary bg-primary text-primary-foreground group-hover:brightness-110",
                  !active && !done && "border-border bg-background text-muted-foreground",
                )}
              >
                {done ? <Check className="booking-pop-late size-4" strokeWidth={3} /> : index + 1}
              </span>
              <span
                aria-hidden
                className={cn(
                  "text-[13px] leading-tight whitespace-nowrap sm:text-sm sm:whitespace-normal",
                  active ? "font-bold text-ink" : "hidden sm:block",
                  done ? "font-semibold text-foreground group-hover:underline group-hover:underline-offset-4" : !active && "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
