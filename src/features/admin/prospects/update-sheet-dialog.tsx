import { toast } from "sonner";
import { ExternalLink } from "@/components/icons";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CopySheetCode, Step } from "./sheet-code";
import { prospectsErrorText, useUpdateSheetStatuses } from "./use-prospects";

/**
 * Pegar el código nuevo en la hoja ya conectada (spec 078): desde ahí, los estados que se configuran en el panel cambian solos la
 * lista de la celda y sus colores. El enlace y la clave son los mismos.
 */
export function UpdateSheetDialog({ open, onOpenChange, url }: { open: boolean; onOpenChange: (open: boolean) => void; url: string | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">{open && <Steps url={url} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function Steps({ url, onDone }: { url: string | null; onDone: () => void }) {
  const update = useUpdateSheetStatuses();
  const check = () =>
    update.mutate(undefined, {
      onSuccess: () => {
        toast.success("Tu hoja ya tiene los estados de ahora");
        onDone();
      },
    });
  return (
    <div className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Actualizar el código de la hoja</DialogTitle>
        <DialogDescription>Una sola vez, desde el computador. Después, los estados que cambies en el panel cambian solos en la hoja. No se toca ningún negocio.</DialogDescription>
      </DialogHeader>
      <ol className="space-y-5">
        <Step number={1} title="Copia el código">
          <CopySheetCode update />
        </Step>
        <Step number={2} title="Pégalo en la hoja">
          <p className="text-muted-foreground">En la hoja: Extensiones → Apps Script. Borra todo lo que hay, pega el código y guárdalo.</p>
          {url && (
            <Button variant="outline" size="sm" asChild>
              <a href={url} target="_blank" rel="noopener noreferrer">
                <ExternalLink /> Abrir la hoja
              </a>
            </Button>
          )}
        </Step>
        <Step number={3} title="Publica la versión nueva">
          <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
            <li>
              Implementar → <strong className="font-medium text-foreground">Administrar las implementaciones</strong> (o Gestionar implementaciones), y toca el lápiz. No uses «Nueva implementación»: sale otro enlace.
            </li>
            <li>
              En «Versión» elige <strong className="font-medium text-foreground">Nueva versión</strong> y toca Implementar. El enlace sigue igual.
            </li>
          </ul>
        </Step>
      </ol>
      {update.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {prospectsErrorText(update.error)}
        </p>
      )}
      <SubmitButton type="button" loading={update.isPending} loadingText="Comprobando…" onClick={check}>
        Ya lo hice, comprobar
      </SubmitButton>
    </div>
  );
}
