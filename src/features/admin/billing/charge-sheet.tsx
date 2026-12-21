import { useQueryClient } from "@tanstack/react-query";
import { Ban, Check } from "@/components/icons";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { queryKeys } from "@/hooks/queries/query-keys";
import { useApproveBillingCharge, useRejectBillingCharge } from "@/hooks/queries/use-admin";
import { useMediaQuery } from "@/hooks/use-media-query";
import { formatUsdAmount } from "@/lib/constants/business";
import { DataError, getErrorMessage } from "@/lib/data";
import { formatDateTime, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminBillingCharge, ISODate } from "@/types";
import { dueText, monthOf, REJECT_REASONS } from "./billing-board";
import { ReceiptPreview } from "./receipt-preview";

interface ChargeSheetProps {
  /** Se conserva al cerrar, para que el panel no se vacíe durante la animación. */
  charge: AdminBillingCharge | null;
  open: boolean;
  today: ISODate;
  /** `resolved`: el cobro cambió, y su fila se va o se mueve. */
  onClose: (resolved: boolean) => void;
  /** «Anular»: cierra el panel y abre su diálogo. */
  onVoid: (charge: AdminBillingCharge) => void;
  onReturnFocus: () => void;
}

/**
 * El panel de un cobro (spec 068, historia 3): el monto que debe haber llegado, de dónde sale, el comprobante y la
 * decisión, en el mismo lugar. Los que ya no están en revisión se ven igual, sin botones. Desde abajo en el celular.
 */
export function ChargeSheet({ charge, open, today, onClose, onVoid, onReturnFocus }: ChargeSheetProps) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  return (
    <Sheet open={open && charge !== null} onOpenChange={(next) => !next && onClose(false)}>
      <SheetContent
        side={isDesktop ? "right" : "bottom"}
        className={cn("gap-0 p-0", isDesktop ? "w-full sm:max-w-lg" : "max-h-[94dvh] rounded-t-2xl")}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
      >
        {charge && (
          <>
            <SheetHeader className="gap-0.5 border-b pr-12">
              <SheetTitle className="text-lg leading-snug font-semibold [overflow-wrap:anywhere]">
                <Link to={`/admin/businesses/${charge.business.id}`} className="hover:underline">
                  {charge.business.name}
                </Link>
              </SheetTitle>
              <SheetDescription>
                {monthOf(charge)}. {dueText(charge, today)}.
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              <Amount charge={charge} />
              {charge.status === "in_review" && charge.rejectionReason && (
                <p className="rounded-lg bg-muted px-3 py-2 text-sm">
                  <span className="font-medium">Lo rechazaste antes:</span> {charge.rejectionReason}
                </p>
              )}
              <ReceiptPreview charge={charge} active={open} />
              {charge.status !== "in_review" && <Outcome charge={charge} />}
            </div>
            {charge.status === "in_review" && <Decision key={charge.id} charge={charge} onDone={() => onClose(true)} onVoid={() => onVoid(charge)} />}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** El monto, en grande: es lo que se compara con el comprobante. Con descuento, de dónde sale. */
function Amount({ charge }: { charge: AdminBillingCharge }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{charge.status === "in_review" ? "Debe haber llegado" : "Monto"}</p>
      <p className="text-4xl leading-tight font-extrabold tracking-[-0.03em] tabular-nums">{formatUsdAmount(charge.amount)}</p>
      {charge.referralDiscount > 0 && (
        <dl className="mt-2 space-y-1 text-sm tabular-nums">
          <Line label="Mensualidad">{formatUsdAmount(charge.baseAmount)}</Line>
          <Line label={plural(charge.referralCount, "recomendación", "recomendaciones")}>−{formatUsdAmount(charge.referralDiscount)}</Line>
        </dl>
      )}
    </div>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** Cómo terminó un cobro ya resuelto (o rechazado): cuándo, cómo, el motivo o la nota, y quién. */
function Outcome({ charge }: { charge: AdminBillingCharge }) {
  const { status } = charge;
  return (
    <dl className="space-y-1.5 border-t pt-4 text-sm">
      {status === "paid" && charge.paidAt && <Line label="Pagado">{formatDateTime(charge.paidAt)}</Line>}
      {status === "paid" && <Line label="Cómo">{charge.paidMethod === "other" ? "Sin comprobante" : "Por transferencia"}</Line>}
      {status === "rejected" && <Line label="Rechazado">{formatDateTime(charge.updatedAt)}</Line>}
      {status === "void" && <Line label="Anulado">{formatDateTime(charge.updatedAt)}</Line>}
      {status === "paid" && charge.paidNote && <Line label="Nota">{charge.paidNote}</Line>}
      {status === "rejected" && charge.rejectionReason && <Line label="Motivo">{charge.rejectionReason}</Line>}
      {status === "void" && charge.voidReason && <Line label="Motivo">{charge.voidReason}</Line>}
      {charge.reviewedByName && <Line label="Por">{charge.reviewedByName}</Line>}
    </dl>
  );
}

/**
 * Los botones del panel, siempre a la vista abajo: «Confirmar pago» resuelve el cobro sin otra ventana y «Rechazar» pide
 * el motivo aquí mismo, con el comprobante todavía a la vista. Lo escrito se conserva al volver.
 */
function Decision({ charge, onDone, onVoid }: { charge: AdminBillingCharge; onDone: () => void; onVoid: () => void }) {
  const approve = useApproveBillingCharge();
  const reject = useRejectBillingCharge();
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const firstReason = useRef<HTMLButtonElement>(null);
  const rejectButton = useRef<HTMLButtonElement>(null);
  const wasRejecting = useRef(false);

  // Al cambiar de vista, el foco pasa a ella (el botón que se tocó ya no está).
  useEffect(() => {
    if (rejecting) firstReason.current?.focus();
    else if (wasRejecting.current) rejectButton.current?.focus();
    wasRejecting.current = rejecting;
  }, [rejecting]);

  /**
   * Si otra persona ya lo resolvió, lo dice, trae la lista al día y cierra. Con otro error, el mensaje va aquí y no en un
   * aviso flotante, que taparía los botones para reintentar.
   */
  const fail = (failure: unknown) => {
    const message = getErrorMessage(failure);
    if (!(failure instanceof DataError && (failure.code === "conflict" || failure.code === "not_found"))) return setFailed(message);
    toast.error(message);
    void queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
    onDone();
  };
  const failure = failed && (
    <p role="alert" className="text-sm text-destructive">
      {failed}
    </p>
  );

  const handleApprove = async () => {
    setFailed(undefined);
    try {
      await approve.mutateAsync(charge.id);
      toast.success(`Pago de ${charge.business.name} confirmado`);
      onDone();
    } catch (problem) {
      fail(problem);
    }
  };

  const handleReject = async (event: FormEvent) => {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError("Elige o escribe el motivo");
      return;
    }
    setFailed(undefined);
    try {
      await reject.mutateAsync({ chargeId: charge.id, reason: reason.trim() });
      toast.success("Comprobante rechazado. Le avisamos al propietario por email.");
      onDone();
    } catch (problem) {
      fail(problem);
    }
  };

  if (rejecting) {
    return (
      <form onSubmit={handleReject} noValidate className="space-y-3 border-t p-4">
        <div role="group" aria-label="Motivos frecuentes" className="flex flex-wrap gap-1.5">
          {REJECT_REASONS.map((option, index) => (
            <Button
              key={option}
              ref={index === 0 ? firstReason : undefined}
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={reason === option}
              className={cn("max-md:h-10", reason === option && "border-primary bg-accent text-ink hover:bg-accent dark:bg-accent")}
              onClick={() => {
                setReason(option);
                setError(undefined);
              }}
            >
              {option}
            </Button>
          ))}
        </div>
        <FormField label="Motivo" error={error} hint="Le llega al propietario por email, y tendrá que subir otro comprobante.">
          {(field) => (
            <Textarea
              {...field}
              rows={2}
              maxLength={300}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setError(undefined);
              }}
            />
          )}
        </FormField>
        {failure}
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11" disabled={reject.isPending} onClick={() => {
              setFailed(undefined);
              setRejecting(false);
            }}
          >
            Volver
          </Button>
          {/* En el oscuro, sin el fondo rojo del botón: con él, el texto no llega a 4,5:1. */}
          <SubmitButton variant="destructive" className="h-11 flex-1 dark:border-destructive/50 dark:bg-transparent dark:hover:bg-destructive/10" loading={reject.isPending}>
            Rechazar y avisar
          </SubmitButton>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3 border-t p-4">
      {failure}
      <div className="flex gap-2">
        <SubmitButton type="button" className="h-11 flex-1" loading={approve.isPending} onClick={handleApprove}>
          {!approve.isPending && <Check aria-hidden />} Confirmar pago
        </SubmitButton>
        <Button ref={rejectButton} type="button" variant="outline" className="h-11" disabled={approve.isPending} onClick={() => {
            setFailed(undefined);
            setRejecting(true);
          }}
        >
          Rechazar
        </Button>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">Al confirmar, le avisamos al propietario por email.</p>
        <Button type="button" size="sm" variant="ghost" className="text-muted-foreground max-md:h-10" disabled={approve.isPending} onClick={onVoid}>
          <Ban aria-hidden /> Anular
        </Button>
      </div>
    </div>
  );
}
