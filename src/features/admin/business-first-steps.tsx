import { Check } from "@/components/icons";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { FIRST_STEP_TEXT, stalledMessage, stepsDone } from "@/features/first-steps/first-steps";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { AdminBusinessDetail } from "@/types";
import { Panel } from "./overview/panel";

/**
 * Los «Primeros pasos» de un negocio que todavía no tiene citas, en su ficha (spec 082): qué le falta y «Escribirle por WhatsApp», con el
 * mensaje ya escrito, que el super admin revisa y envía. Con la primera cita, la tarjeta desaparece.
 */
export function BusinessFirstSteps({ detail }: { detail: AdminBusinessDetail }) {
  const { business, owner, firstSteps } = detail;
  if (!firstSteps || firstSteps.some((step) => step.key === "appointment" && step.done)) return null;
  const url = business.phone ? getWhatsAppUrl(business.phone, business.timezone, stalledMessage(owner?.name.split(" ")[0] ?? "", business.name)) : null;

  return (
    <Panel
      id="primeros-pasos"
      title="Todavía no tiene citas"
      aside={<span className="shrink-0 text-xs font-semibold text-ink tabular-nums">{`${stepsDone(firstSteps)} de ${firstSteps.length} pasos`}</span>}
    >
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {firstSteps.map(({ key, done }) => (
            <li key={key} className={cn("inline-flex items-center gap-2", done && "text-muted-foreground")}>
              <span
                aria-hidden
                className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", done ? "bg-primary text-primary-foreground" : "ring-1 ring-foreground/30 ring-inset")}
              >
                {done && <Check className="size-3" />}
              </span>
              {FIRST_STEP_TEXT[key].admin}
              <span className="sr-only">{done ? ": listo" : ": falta"}</span>
            </li>
          ))}
        </ul>
        {url && (
          <Button asChild>
            <a href={url} target="_blank" rel="noreferrer">
              <WhatsAppIcon className="text-current" /> Escribirle por WhatsApp
            </a>
          </Button>
        )}
      </div>
    </Panel>
  );
}
