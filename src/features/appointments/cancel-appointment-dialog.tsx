import { Loader2 } from "@/components/icons";
import { useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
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
import { TEAM_CANCEL_REASON_LABELS, TEAM_CANCEL_REASONS } from "@/lib/constants/appointment-status";
import type { TeamCancelInput } from "@/lib/validations/appointment";
import type { TeamCancelReason } from "@/types";
import { CancelNoteField, CancelReasonOptions } from "./cancel-reason-options";

interface CancelAppointmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** Si falla, el llamador muestra el error y el diálogo queda abierto con lo elegido. */
  onConfirm: (cancel: TeamCancelInput) => Promise<void>;
}

/**
 * «¿Cancelar esta cita?» con el motivo (spec 058): obligatorio, de la lista del equipo, y una nota opcional.
 * Sin motivo no cancela: lo pide debajo de la lista y lleva el foco ahí. Lo usan la ficha («Cancelar cita» y
 * «Cancelar ésta y las siguientes») y la lista «Por cerrar».
 */
export function CancelAppointmentDialog({ open, onOpenChange, title, description, confirmLabel, onConfirm }: CancelAppointmentDialogProps) {
  const id = useId();
  const groupRef = useRef<HTMLDivElement>(null);
  const [reason, setReason] = useState<TeamCancelReason | null>(null);
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);
  const [pending, setPending] = useState(false);
  // Cada vez que se abre empieza de cero: el motivo de otra cita no queda elegido.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setReason(null);
      setNote("");
      setMissing(false);
    }
  }

  const confirm = async (event: MouseEvent) => {
    event.preventDefault();
    if (!reason) {
      setMissing(true);
      groupRef.current?.querySelector<HTMLInputElement>("input[type=radio]")?.focus();
      return;
    }
    setPending(true);
    try {
      await onConfirm({ reason, note: note.trim() || null });
      onOpenChange(false);
    } catch {
      // El llamador muestra el error (toast); el diálogo queda abierto con lo elegido.
    } finally {
      setPending(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto data-[size=default]:max-w-[calc(100vw-2rem)] data-[size=default]:sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-4 text-left">
          <div className="grid gap-2" ref={groupRef}>
            <p id={`${id}-label`} className="text-sm font-medium">
              ¿Por qué se cancela?
            </p>
            <CancelReasonOptions
              name={`${id}-reason`}
              labelledBy={`${id}-label`}
              reasons={TEAM_CANCEL_REASONS}
              labels={TEAM_CANCEL_REASON_LABELS}
              value={reason}
              onChange={(next) => {
                setReason(next);
                setMissing(false);
              }}
              errorId={missing ? `${id}-error` : undefined}
              disabled={pending}
            />
            {missing && (
              <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
                Elige el motivo.
              </p>
            )}
          </div>
          <CancelNoteField id={`${id}-note`} value={note} onChange={setNote} disabled={pending} hint="La ve tu equipo, no el paciente." />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Volver</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={confirm} disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
