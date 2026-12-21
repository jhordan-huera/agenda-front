import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useMarkBillingChargePaid, useVoidBillingCharge } from "@/hooks/queries/use-admin";
import { formatUsdAmount } from "@/lib/constants/business";
import { getErrorMessage } from "@/lib/data";
import type { AdminBillingCharge } from "@/types";
import { monthOf } from "./billing-board";

export type ChargeDialogKind = "paid" | "void";

interface ChargeDialogProps {
  /** Se conserva al cerrar, para que el texto no cambie durante la animación. */
  action: { kind: ChargeDialogKind; charge: AdminBillingCharge } | null;
  open: boolean;
  /** `resolved`: el cobro cambió, y su fila se va o se mueve. */
  onClose: (resolved: boolean) => void;
  /** Devuelve el foco a la lista (los diálogos se abren desde un menú o desde el panel, que ya no están). */
  onReturnFocus: () => void;
}

/** «Pagado sin comprobante» y «Anular» (spec 029), los dos con su nota o su motivo. */
export function ChargeDialog({ action, open, onClose, onReturnFocus }: ChargeDialogProps) {
  return (
    <Dialog open={open && Boolean(action)} onOpenChange={(next) => !next && onClose(false)}>
      <DialogContent
        className="sm:max-w-md"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        {action?.kind === "paid" && <PaidForm key={action.charge.id} charge={action.charge} onDone={() => onClose(true)} onCancel={() => onClose(false)} />}
        {action?.kind === "void" && <VoidForm key={action.charge.id} charge={action.charge} onDone={() => onClose(true)} onCancel={() => onClose(false)} />}
      </DialogContent>
    </Dialog>
  );
}

interface ChargeFormProps {
  charge: AdminBillingCharge;
  onDone: () => void;
  onCancel: () => void;
}

/** «Pagado sin comprobante»: el pago llegó por otra vía; la nota (opcional) sólo la ves tú. */
function PaidForm({ charge, onDone, onCancel }: ChargeFormProps) {
  const markPaid = useMarkBillingChargePaid();
  const [note, setNote] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await markPaid.mutateAsync({ chargeId: charge.id, input: { note: note.trim() } });
      toast.success(`Pago de ${charge.business.name} confirmado`);
      onDone();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Pagado sin comprobante: {charge.business.name}</DialogTitle>
        <DialogDescription>
          {monthOf(charge)}: {formatUsdAmount(charge.amount)}. Le avisamos por email y sus descuentos de referidos quedan aplicados.
        </DialogDescription>
      </DialogHeader>
      <FormField label="Cómo pagó" optional hint="Sólo la ves tú: «Efectivo», «Depósito en ventanilla»…">
        {(field) => <Textarea {...field} rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <SubmitButton loading={markPaid.isPending}>Marcar pagado</SubmitButton>
      </DialogFooter>
    </form>
  );
}

/** «Anular», con el motivo: le llega al propietario por email. */
function VoidForm({ charge, onDone, onCancel }: ChargeFormProps) {
  const voidCharge = useVoidBillingCharge();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError("Escribe el motivo");
      return;
    }
    try {
      await voidCharge.mutateAsync({ chargeId: charge.id, reason: reason.trim() });
      toast.success("Cobro anulado. Le avisamos al propietario por email.");
      onDone();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Anular el cobro de {charge.business.name}</DialogTitle>
        <DialogDescription>
          {monthOf(charge)}: {formatUsdAmount(charge.amount)}. Ya no se le cobra; si usaba descuentos de referidos, vuelven a quedar para el
          cobro siguiente.
        </DialogDescription>
      </DialogHeader>
      <FormField label="Motivo" error={error} hint="Lo verá el propietario en el email.">
        {(field) => (
          <Textarea
            {...field}
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setError(undefined);
            }}
          />
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        {/* En el oscuro, sin el fondo rojo del botón: con él, el texto no llega a 4,5:1. */}
        <SubmitButton variant="destructive" className="dark:border-destructive/50 dark:bg-transparent dark:hover:bg-destructive/10" loading={voidCharge.isPending}>
          Anular el cobro
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
