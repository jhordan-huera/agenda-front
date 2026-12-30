import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { CircleCheck, Loader2, Wallet } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { usePayAtVisit } from "@/hooks/queries/use-public-booking";
import { getErrorMessage } from "@/lib/data";

/**
 * «Pagaré en la consulta» (spec 082), en la página de pago: detiene los recordatorios del comprobante de esta cita. Abrir la página nunca lo
 * marca, tampoco con `?consulta=1` (el enlace del email, `focused`): sólo lleva hasta aquí. Los correos abren los enlaces para revisarlos.
 */
export function PayAtVisitCard({ token, chosen, focused }: { token: string; chosen: boolean; focused: boolean }) {
  const save = usePayAtVisit(token);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focused) box.current?.scrollIntoView({ block: "center" });
  }, [focused]);

  const choose = (atVisit: boolean) =>
    save.mutate(atVisit, {
      onSuccess: () => toast.success(atVisit ? "Listo: pagas en la consulta" : "Listo: pagas por transferencia"),
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  return (
    <section ref={box} aria-labelledby="pay-at-visit-title" className="rounded-2xl border bg-background p-5 sm:p-6">
      <h3 id="pay-at-visit-title" className="flex items-start gap-2 text-lg leading-snug font-bold">
        {chosen ? (
          <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
        ) : (
          <Wallet className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        )}
        {chosen ? "Pagas en la consulta" : "¿Prefieres pagar en la consulta?"}
      </h3>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {chosen
          ? "El negocio ya lo sabe y no te recordaremos más el comprobante de esta cita. Si cambias de idea, todavía puedes transferir."
          : "Avísale al negocio y no te recordaremos más el comprobante de esta cita."}
      </p>
      <Button variant="outline" className="mt-4 h-11 px-5 max-sm:w-full" disabled={save.isPending} onClick={() => choose(!chosen)}>
        {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
        {chosen ? "Prefiero transferir" : "Pagaré en la consulta"}
      </Button>
    </section>
  );
}
