import { Check, Mail } from "@/components/icons";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { FIRST_STEP_TEXT, stalledMessage, stepsDone } from "@/features/first-steps/first-steps";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { AdminBusinessDetail } from "@/types";
import { ShareBar } from "./figure-card";
import { Panel } from "./overview/panel";

/**
 * Los «Primeros pasos» de un negocio que todavía no tiene citas, en su ficha (spec 082): qué le falta y «Escribirle por WhatsApp», con el
 * mensaje ya escrito, que el super admin revisa y envía. Si el negocio no puso su teléfono, el mismo mensaje sale por email. Con la
 * primera cita, la tarjeta desaparece.
 */
export function BusinessFirstSteps({ detail }: { detail: AdminBusinessDetail }) {
  const { business, owner, firstSteps } = detail;
  if (!firstSteps || firstSteps.some((step) => step.key === "appointment" && step.done)) return null;
  const done = stepsDone(firstSteps);
  const message = stalledMessage(owner?.name.split(" ")[0] ?? "", business.name);
  const whatsApp = business.phone ? getWhatsAppUrl(business.phone, business.timezone, message) : null;
  const email = owner?.email || business.email;

  return (
    <Panel
      id="primeros-pasos"
      title="Todavía no tiene citas"
      className="@container"
      aside={<span className="shrink-0 text-xs font-semibold whitespace-nowrap text-ink tabular-nums">{`${done} de ${firstSteps.length} pasos`}</span>}
    >
      <ShareBar share={done / firstSteps.length} className="mt-3" />
      <ul className="mt-3 grid grid-cols-1 gap-2 @[18rem]:grid-cols-2 @[52rem]:grid-cols-4">
        {firstSteps.map(({ key, done: ready }) => (
          <li key={key} className={cn("flex items-center gap-2 rounded-lg px-2.5 py-2.5 text-[0.8125rem] leading-tight", ready ? "bg-accent text-ink" : "bg-muted/60 font-medium")}>
            <span
              aria-hidden
              className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", ready ? "bg-primary text-primary-foreground" : "ring-1 ring-foreground/30 ring-inset")}
            >
              {ready && <Check className="size-3" />}
            </span>
            {FIRST_STEP_TEXT[key].admin}
            <span className="sr-only">{ready ? ": listo" : ": falta"}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-col gap-3 @[34rem]:flex-row @[34rem]:items-center @[34rem]:justify-between">
        <p className="text-[0.8125rem] text-muted-foreground">
          {whatsApp
            ? "El mensaje ya va escrito: lo revisas y lo envías tú."
            : email
              ? "No ha puesto su teléfono. El mensaje ya va escrito: lo revisas y lo envías tú."
              : "No tiene teléfono ni email guardados."}
        </p>
        {whatsApp ? (
          <Button asChild className="@max-[16rem]:px-2 @max-[16rem]:text-[0.8125rem]">
            <a href={whatsApp} target="_blank" rel="noreferrer">
              <WhatsAppIcon className="text-current" /> Escribirle por WhatsApp
            </a>
          </Button>
        ) : (
          email && (
            <Button asChild className="@max-[16rem]:px-2 @max-[16rem]:text-[0.8125rem]">
              <a href={`mailto:${email}?subject=${encodeURIComponent("Tu agenda en Agenda360")}&body=${encodeURIComponent(message)}`}>
                <Mail /> Escribirle por email
              </a>
            </Button>
          )
        )}
      </div>
    </Panel>
  );
}
