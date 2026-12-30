import type { ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Check, Copy } from "@/components/icons";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { useShareBooking } from "@/features/booking-link/use-share-booking";
import { useCloseFirstSteps, useFirstSteps } from "@/hooks/queries/use-first-steps";
import { getErrorMessage } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { Business, FirstStep } from "@/types";
import { FIRST_STEP_TEXT, stepsDone } from "./first-steps";

/**
 * «Primeros pasos» (spec 082): lo primero de Inicio en un negocio nuevo. Cada paso se marca solo cuando está hecho, y con los cuatro la
 * tarjeta desaparece; «Ocultar» la quita para todo el equipo.
 */
export function FirstStepsCard({ business, onCreateAppointment, className }: { business: Pick<Business, "slug" | "name">; onCreateAppointment: () => void; className?: string }) {
  const { data: list } = useFirstSteps();
  const close = useCloseFirstSteps();
  const share = useShareBooking(business);
  if (!list?.open) return null;

  const done = stepsDone(list.steps);
  // El que toca ahora lleva el botón lleno; los demás, sólo el borde.
  const next = list.steps.find((step) => !step.done)?.key;
  const variant = (key: FirstStep) => (key === next ? "default" : "outline");
  const actions: Record<FirstStep, ReactNode> = {
    logo: (
      <Button asChild size="sm" variant={variant("logo")}>
        <Link to="/dashboard/settings?tab=negocio">Subir mi logo</Link>
      </Button>
    ),
    services: (
      <Button asChild size="sm" variant={variant("services")}>
        <Link to="/dashboard/services">Ver mis servicios</Link>
      </Button>
    ),
    link: (
      <>
        <Button asChild size="sm" variant={variant("link")}>
          <a href={share.whatsAppUrl} target="_blank" rel="noreferrer" onClick={share.markShared}>
            <WhatsAppIcon className={next === "link" ? "text-current" : undefined} /> Compartir
          </a>
        </Button>
        <Button size="sm" variant="outline" onClick={share.copy}>
          {share.copied ? <Check /> : <Copy />} {share.copied ? "Copiado" : "Copiar"}
        </Button>
      </>
    ),
    appointment: (
      <Button size="sm" variant={variant("appointment")} onClick={onCreateAppointment}>
        Nueva cita
      </Button>
    ),
  };

  const hide = () =>
    close.mutate(undefined, {
      onSuccess: () => toast.success("Lista oculta"),
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  // Con uno solo por hacer, una línea (spec 083).
  if (next && done === list.steps.length - 1) {
    return (
      <section
        aria-labelledby="first-steps-heading"
        className={cn("order-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-ink/25 bg-card py-2.5 pr-2.5 pl-4 shadow-[0_1px_2px_rgb(16_24_40/0.04)]", className)}
      >
        <h2 id="first-steps-heading" className="min-w-0 text-sm">
          <span className="font-bold">Te falta 1 paso.</span> <span className="text-muted-foreground">{FIRST_STEP_TEXT[next].title}</span>
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {actions[next]}
          <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={close.isPending} onClick={hide}>
            Ocultar
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="first-steps-heading" className={cn("@container rounded-2xl border border-ink/25 bg-card p-4 shadow-[0_1px_2px_rgb(16_24_40/0.04)] sm:p-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id="first-steps-heading" className="text-xl font-bold tracking-[-0.01em]">
            Primeros pasos
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Deja tu agenda lista para recibir reservas.</p>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm font-semibold text-ink tabular-nums">
            {done} de {list.steps.length} listos
          </p>
          <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={close.isPending} onClick={hide}>
            Ocultar
          </Button>
        </div>
      </div>
      <div aria-hidden className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
        <span className="panel-grow-x block h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none" style={{ width: `${(done / list.steps.length) * 100}%` }} />
      </div>
      <ol className="mt-4 grid grid-cols-1 gap-2 @[38rem]:grid-cols-2 @[38rem]:gap-3 @[70rem]:grid-cols-4">
        {list.steps.map(({ key, done: ready }, index) => (
          <li key={key} className={cn("flex min-w-0 flex-col rounded-xl border p-3 @[38rem]:p-4", ready ? "bg-muted/50" : key === next && "border-ink/40 bg-accent/40")}>
            <p className="flex items-center gap-2.5 font-semibold">
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums",
                  ready ? "bg-primary text-primary-foreground" : "bg-accent text-ink ring-1 ring-ink/30 ring-inset",
                )}
              >
                {ready ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span className={cn("min-w-0", ready && "text-muted-foreground")}>
                {FIRST_STEP_TEXT[key].title}
                {ready && <span className="sr-only">: listo</span>}
              </span>
            </p>
            {!ready && (
              <>
                <p className="mt-1.5 text-sm text-muted-foreground">{FIRST_STEP_TEXT[key].hint}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-3">{actions[key]}</div>
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
