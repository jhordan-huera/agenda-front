import { useRef, useState, type ChangeEvent, type ComponentProps } from "react";
import { toast } from "sonner";
import { Upload } from "@/components/icons";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/format";
import { lostBy, type ProspectsBook } from "./prospects";
import { prospectsErrorText, readProspectsBook, useSaveProspects } from "./use-prospects";

/** El tope de la API. */
const MAX_BYTES = 1024 * 1024;

/**
 * «Subir Excel» (spec 075). Se lee antes de guardarlo: si le falta algo, dice qué corregir. Si ya hay uno, pregunta con lo que
 * trae y lo que se perdería del que está.
 */
export function UploadProspects({ current, ...props }: { current: ProspectsBook | null } & ComponentProps<typeof Button>) {
  const input = useRef<HTMLInputElement>(null);
  const save = useSaveProspects();
  const [pending, setPending] = useState<{ bytes: Uint8Array<ArrayBuffer>; book: ProspectsBook } | null>(null);
  const [open, setOpen] = useState(false);

  const store = async (bytes: Uint8Array<ArrayBuffer>) => {
    try {
      await save.mutateAsync({ file: bytes });
      toast.success("Excel guardado");
    } catch (error) {
      toast.error(prospectsErrorText(error));
      throw error;
    }
  };

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // El mismo archivo otra vez también avisa.
    event.target.value = "";
    if (!file) return;
    try {
      if (!/\.xlsx$/i.test(file.name)) throw new Error("Tiene que ser un Excel (.xlsx).");
      if (file.size > MAX_BYTES) throw new Error("El Excel pesa más de 1 MB.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const book = await readProspectsBook(bytes);
      if (!current) return await store(bytes).catch(() => undefined);
      setPending({ bytes, book });
      setOpen(true);
    } catch (error) {
      toast.error(prospectsErrorText(error), { duration: 10_000 });
    }
  };

  const lost = pending && current ? lostBy(current, pending.book) : null;
  const warnings = lost && [
    ...(lost.prospects.length ? [`${plural(lost.prospects.length, "negocio", "negocios")} (${lost.prospects.slice(0, 3).join(", ")}${lost.prospects.length > 3 ? "…" : ""})`] : []),
    ...(lost.history ? [plural(lost.history, "anotación", "anotaciones")] : []),
  ];

  return (
    <>
      <input ref={input} type="file" accept=".xlsx" className="sr-only" tabIndex={-1} aria-label="Elegir el Excel" onChange={choose} />
      <Button {...props} disabled={save.isPending} onClick={() => input.current?.click()}>
        <Upload /> Subir Excel
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="¿Reemplazar el Excel del sistema?"
        description={
          pending
            ? `El que elegiste tiene ${plural(pending.book.prospects.length, "negocio", "negocios")} y ${plural(pending.book.history.length, "anotación", "anotaciones")}. ` +
              (warnings?.length ? `Ojo: le faltan cosas que sí están en el sistema y se perderían: ${warnings.join(" y ")}.` : "Tiene todo lo que hay en el sistema.")
            : ""
        }
        confirmLabel="Reemplazar"
        destructive={Boolean(warnings?.length)}
        onConfirm={async () => {
          if (pending) await store(pending.bytes);
        }}
      />
    </>
  );
}
