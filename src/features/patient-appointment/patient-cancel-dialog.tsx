import { Loader2 } from "@/components/icons";
import { useId, useState, type MouseEvent } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CancelNoteField, CancelReasonOptions } from "@/features/appointments/cancel-reason-options";
import { PATIENT_CANCEL_REASON_LABELS, PATIENT_CANCEL_REASONS } from "@/lib/constants/appointment-status";
import type { PatientCancelInput } from "@/lib/validations/appointment";
import type { PatientCancelReason } from "@/types";

interface PatientCancelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Si falla, el diálogo queda abierto con lo elegido (el error lo muestra quien cancela). */
  onConfirm: (input: PatientCancelInput) => Promise<void>;
}

/**
 * «¿Seguro que quieres cancelar tu cita?» en «Tu cita» (spec 058): el motivo y la nota son opcionales y los
 * ve sólo el consultorio. Sin elegir nada, cancela igual que antes.
 */
export function PatientCancelDialog({ open, onOpenChange, title, onConfirm }: PatientCancelDialogProps) {
  const id = useId();
  const [reason, setReason] = useState<PatientCancelReason | null>(null);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  const confirm = async (event: MouseEvent) => {
    event.preventDefault();
    setPending(true);
    try {
      await onConfirm({ reason, note: note.trim() || null });
      onOpenChange(false);
    } catch {
      // Quien cancela muestra el error; el diálogo queda abierto.
    } finally {
      setPending(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto data-[size=default]:max-w-[calc(100vw-2rem)] data-[size=default]:sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>La hora quedará libre para otra persona.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-4 text-left">
          <div className="grid gap-2">
            <p id={`${id}-label`} className="text-sm font-medium">
              ¿Por qué cancelas? (opcional)
            </p>
            <CancelReasonOptions
              name={`${id}-reason`}
              labelledBy={`${id}-label`}
              reasons={PATIENT_CANCEL_REASONS}
              labels={PATIENT_CANCEL_REASON_LABELS}
              value={reason}
              onChange={setReason}
              disabled={pending}
            />
          </div>
          <CancelNoteField id={`${id}-note`} value={note} onChange={setNote} disabled={pending} hint="Lo verá el consultorio." />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Volver</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={confirm} disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            Sí, cancelar mi cita
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
