import { ExternalLink, FileText, RotateCw } from "@/components/icons";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBillingReceipt } from "@/hooks/queries/use-admin";
import { openSignedUrl } from "@/hooks/queries/use-billing";
import { BILLING_RECEIPT_RETENTION_MONTHS } from "@/lib/constants/business";
import { data, getErrorMessage } from "@/lib/data";
import { formatClockTime, formatDayMonth } from "@/lib/format";
import type { AdminBillingCharge, BillingReceipt } from "@/types";

/** El hueco del comprobante: el mismo alto mínimo mientras carga, con la foto y con un aviso, para que nada salte. */
const FRAME = "flex min-h-64 w-full flex-col items-center justify-center gap-3 rounded-lg bg-muted/60 p-4 text-center text-sm text-muted-foreground ring-1 ring-foreground/10";

/**
 * El comprobante de una mensualidad dentro del panel (spec 068). Las fotos se ven aquí, con su enlace firmado; los PDF
 * se abren en otra pestaña, porque la CSP sólo deja mostrar imágenes del almacenamiento. Si el navegador no sabe mostrar
 * la foto (las HEIC de un iPhone), también se ofrece abrirla. `active`: sólo pide el enlace con el panel abierto.
 */
export function ReceiptPreview({ charge, active }: { charge: AdminBillingCharge; active: boolean }) {
  if (charge.receipt) return <Receipt key={charge.receipt.id} chargeId={charge.id} receipt={charge.receipt} active={active} />;
  if (charge.paidMethod === "other" || charge.status === "void") return null;
  return <p className={FRAME}>El comprobante ya se borró: se guardan {BILLING_RECEIPT_RETENTION_MONTHS} meses.</p>;
}

function Receipt({ chargeId, receipt, active }: { chargeId: string; receipt: BillingReceipt; active: boolean }) {
  const isPdf = receipt.contentType === "application/pdf";
  const link = useBillingReceipt(chargeId, receipt.id, active && !isPdf);
  const [broken, setBroken] = useState(false);
  const openReceipt = () =>
    openSignedUrl(() => data.admin.getBillingReceiptUrl(chargeId)).catch((error: unknown) => toast.error(getErrorMessage(error)));

  const openButton = (label: string) => (
    <Button type="button" size="sm" variant="outline" className="bg-background max-md:h-10" onClick={openReceipt}>
      <ExternalLink aria-hidden /> {label}
    </Button>
  );

  return (
    <section aria-label="Comprobante" className="space-y-2">
      <div className="flex min-h-8 items-center justify-between gap-3 max-md:min-h-10">
        <p className="text-xs text-muted-foreground">
          Subido el {formatDayMonth(receipt.createdAt)}, {formatClockTime(receipt.createdAt)}
        </p>
        {!isPdf && !broken && link.data && openButton("Ver en grande")}
      </div>
      {isPdf ? (
        <div className={FRAME}>
          <FileText className="size-8" aria-hidden />
          <p className="max-w-full [overflow-wrap:anywhere]">{receipt.fileName}</p>
          {openButton("Abrir el PDF")}
        </div>
      ) : broken ? (
        <div className={FRAME}>
          <p>Este navegador no puede mostrar la foto aquí.</p>
          {openButton("Abrir en otra pestaña")}
        </div>
      ) : link.isError ? (
        <div className={FRAME} role="alert">
          <p>No pudimos cargar el comprobante.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" size="sm" variant="outline" className="bg-background max-md:h-10" onClick={() => void link.refetch()}>
              <RotateCw aria-hidden /> Reintentar
            </Button>
            {openButton("Abrir en otra pestaña")}
          </div>
        </div>
      ) : link.data ? (
        <div className={`${FRAME} p-2`}>
          <img
            src={link.data.url}
            alt="Comprobante de la transferencia"
            referrerPolicy="no-referrer"
            className="max-h-[28rem] max-w-full rounded-md object-contain"
            onError={() => setBroken(true)}
          />
        </div>
      ) : (
        <Skeleton className="h-64 w-full rounded-lg" />
      )}
    </section>
  );
}
