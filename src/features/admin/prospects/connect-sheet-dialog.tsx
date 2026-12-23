import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Check, Copy, ExternalLink } from "@/components/icons";
import { FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { data } from "@/lib/data";
import { prospectsErrorText, useSaveProspects } from "./use-prospects";

/** Conectar una hoja de Google (spec 076): los cuatro pasos, con el código para pegar. `count`: lo que se pasa a la hoja. */
export function ConnectSheetDialog({ open, onOpenChange, count }: { open: boolean; onOpenChange: (open: boolean) => void; count: number }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">{open && <Steps count={count} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3">
      <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
        {number}
      </span>
      <div className="space-y-2 pt-0.5 text-sm">
        <p className="font-medium">{title}</p>
        {children}
      </div>
    </li>
  );
}

function Steps({ count, onDone }: { count: number; onDone: () => void }) {
  const save = useSaveProspects();
  // Se pide al abrir: el botón lo copia al momento (hay navegadores que no dejan copiar después de esperar).
  const code = useQuery({ queryKey: ["admin", "prospects-sheet-code"], queryFn: () => data.admin.getProspectsSheetCode(), gcTime: 0, staleTime: Infinity, retry: false });
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string>();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code.data!.code);
      setCopied(true);
      toast.success("Código copiado");
    } catch {
      toast.error("No se pudo copiar. Inténtalo desde Chrome o Safari.");
    }
  };
  const connect = (event: FormEvent) => {
    event.preventDefault();
    if (!url.trim()) return setError("Pega el enlace de la aplicación web");
    save.mutate(
      { connect: url },
      {
        onSuccess: () => {
          toast.success("Hoja de Google conectada");
          onDone();
        },
        onError: (failure) => setError(prospectsErrorText(failure)),
      },
    );
  };

  return (
    <form onSubmit={connect} noValidate className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Conectar con Google Sheets</DialogTitle>
        <DialogDescription>
          Unos 10 minutos, una sola vez y desde el computador. {count > 0 && `Los ${count} negocios, sus estados y el historial pasan a la hoja, con una pestaña por especialidad.`}
        </DialogDescription>
      </DialogHeader>
      <ol className="space-y-5">
        <Step number={1} title="Crea una hoja nueva en tu cuenta de Google">
          <p className="text-muted-foreground">Ponle un nombre, por ejemplo «Prospectos Agenda360».</p>
          <Button variant="outline" size="sm" asChild>
            <a href="https://sheets.new" target="_blank" rel="noopener noreferrer">
              <ExternalLink /> Abrir una hoja nueva
            </a>
          </Button>
        </Step>
        <Step number={2} title="Pega el código en la hoja">
          <p className="text-muted-foreground">En la hoja: Extensiones → Apps Script. Borra lo que aparezca, pega el código y guárdalo. No lo compartas: tiene la clave de tu conexión.</p>
          <Button type="button" variant="outline" size="sm" disabled={!code.data} onClick={copy}>
            {copied ? <Check /> : <Copy />} {copied ? "Copiado" : "Copiar el código"}
          </Button>
          {code.isError && <p className="text-destructive">{prospectsErrorText(code.error)}</p>}
        </Step>
        <Step number={3} title="Publícalo como aplicación web">
          <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
            <li>Implementar → Nueva implementación y, en el engranaje, «Aplicación web».</li>
            <li>
              Ejecutar como: <strong className="font-medium text-foreground">Yo</strong>. Quién tiene acceso: <strong className="font-medium text-foreground">Cualquier persona</strong>. Sin la clave, nadie ve nada.
            </li>
            <li>Toca Implementar y autoriza el acceso. Google avisa que no verificó la aplicación, porque el código es tuyo: Configuración avanzada → Ir al proyecto → Permitir.</li>
          </ul>
        </Step>
        <Step number={4} title="Pega aquí la URL de la aplicación web">
          <FormField label="Enlace" error={error} hint="Empieza con https://script.google.com/macros/s/ y termina en /exec">
            {(field) => (
              <Input
                {...field}
                type="url"
                autoComplete="off"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  setError(undefined);
                }}
              />
            )}
          </FormField>
        </Step>
      </ol>
      <SubmitButton loading={save.isPending} loadingText="Conectando… puede tardar unos segundos">
        Conectar
      </SubmitButton>
    </form>
  );
}
