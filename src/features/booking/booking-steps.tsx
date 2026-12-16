import { Check } from "@/components/icons";
import { cn } from "@/lib/utils";

export type BookingStep = "service" | "professional" | "datetime" | "details" | "confirm" | "payment";

const STEP_LABELS: Record<BookingStep, string> = {
  service: "Servicio",
  professional: "Profesional",
  datetime: "Fecha y hora",
  details: "Tus datos",
  confirm: "Confirmar",
  payment: "Pago",
};

/**
 * Los pasos de la reserva como círculos numerados unidos por una línea (spec 055, pedido del dueño: «que se van
 * pintando cuando se pase»). Al avanzar, primero se llena la línea hacia el paso siguiente y después se pinta su
 * círculo (booking.css). El actual va pintado y con un aro; el hecho, pintado con un check, se toca para volver; el
 * que falta, en blanco. En el móvil sólo se ve el nombre del actual (los demás lo dicen a los lectores de pantalla).
 * En el paso «Pago» (spec 056) la cita ya está reservada: los hechos se ven con su check, pero ya no se tocan
 * (`locked`). Con 6 círculos, en el celular son un poco más chicos para que la línea entre ellos se siga viendo.
 */
export function BookingSteps({
  steps,
  current,
  locked = false,
  onStepClick,
}: {
  /** Los pasos de esta reserva ("Profesional" sólo con varias agendas; "Pago" sólo si se paga por transferencia). */
  steps: BookingStep[];
  current: BookingStep;
  /** La cita ya está reservada: no se puede volver a los pasos hechos. */
  locked?: boolean;
  onStepClick: (step: BookingStep) => void;
}) {
  const currentIndex = steps.indexOf(current);
  const compact = steps.length >= 6;

  return (
    <ol className={cn("grid", steps.length >= 6 ? "grid-cols-6" : steps.length === 5 ? "grid-cols-5" : "grid-cols-4")}>
      {steps.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        const canGoBack = done && !locked;
        const label = STEP_LABELS[step];
        return (
          <li key={step} className="relative min-w-0">
            {index < steps.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute h-[3px] overflow-hidden rounded-full bg-border sm:top-[17px] sm:right-[calc(-50%+1.5rem)] sm:left-[calc(50%+1.5rem)]",
                  compact
                    ? "top-[12.5px] right-[calc(-50%+1rem)] left-[calc(50%+1rem)]"
                    : "top-[15px] right-[calc(-50%+1.25rem)] left-[calc(50%+1.25rem)]",
                )}
              >
                <span className="booking-step-line block size-full bg-primary" style={{ transform: `scaleX(${done ? 1 : 0})` }} />
              </span>
            )}
            <button
              type="button"
              disabled={!canGoBack}
              onClick={() => onStepClick(step)}
              aria-current={active ? "step" : undefined}
              aria-label={`Paso ${index + 1}: ${label}${done ? " (hecho)" : ""}`}
              className="group flex w-full flex-col items-center gap-2 rounded-lg pb-1 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default"
            >
              <span
                aria-hidden
                className={cn(
                  "booking-step-dot grid shrink-0 place-items-center rounded-full border-2 text-sm font-bold tabular-nums sm:size-9",
                  compact ? "size-7" : "size-8",
                  active && "border-primary bg-primary text-primary-foreground shadow-[0_0_0_5px_var(--highlight)]",
                  done && "border-primary bg-primary text-primary-foreground",
                  canGoBack && "group-hover:brightness-110",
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
                  done ? "font-semibold text-foreground" : !active && "text-muted-foreground",
                  canGoBack && "group-hover:underline group-hover:underline-offset-4",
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
