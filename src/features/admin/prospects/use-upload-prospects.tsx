import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { SubmitButton } from "@/components/shared/submit-button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { plural } from "@/lib/format";
import { lostBy, newFrom, type ProspectsBook } from "./prospects";
import { optionsFor, prospectsErrorText, readProspectsBook, useSaveProspects, type StoredProspects } from "./use-prospects";

/** El tope de la API. */
const MAX_BYTES = 1024 * 1024;
const businesses = (count: number) => plural(count, "negocio", "negocios");
const notes = (count: number) => plural(count, "anotación", "anotaciones");

/**
 * «Subir Excel» (specs 075 y 076). Se lee antes de guardarlo: si le falta algo, dice qué corregir. Con una lista ya empezada
 * ofrece agregar sólo los que no están; con el Excel del sistema también reemplazarlo todo, diciendo qué se perdería.
 * `element` va una vez en la página; `pick` abre el selector de archivos.
 */
export function useUploadProspects(stored: StoredProspects | null) {
  const input = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const save = useSaveProspects();
  const [chosen, setChosen] = useState<{ bytes: Uint8Array<ArrayBuffer>; book: ProspectsBook } | null>(null);
  const [open, setOpen] = useState(false);
  const [doing, setDoing] = useState<"add" | "replace">("add");

  const run = (action: "add" | "replace", change: Parameters<typeof save.mutate>[0], message: string) => {
    setDoing(action);
    save.mutate(change, {
      onSuccess: () => {
        toast.success(message);
        setOpen(false);
      },
      onError: (error) => toast.error(prospectsErrorText(error)),
    });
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
      const book = await readProspectsBook(bytes, await optionsFor(queryClient));
      if (!stored) return run("replace", { file: bytes }, "Excel guardado");
      setChosen({ bytes, book });
      setOpen(true);
    } catch (error) {
      toast.error(prospectsErrorText(error), { duration: 10_000 });
    }
  };

  const { count: fresh, prioritized } = chosen && stored ? newFrom(stored.book, chosen.book) : { count: 0, prioritized: 0 };
  const lost = chosen && stored?.source === "excel" ? lostBy(stored.book, chosen.book) : null;
  const losing = lost && [...(lost.prospects.length ? [`${businesses(lost.prospects.length)} (${lost.prospects.slice(0, 3).join(", ")}${lost.prospects.length > 3 ? "…" : ""})`] : []), ...(lost.history ? [notes(lost.history)] : [])];

  const element = (
    <>
      <input ref={input} type="file" accept=".xlsx" className="sr-only" tabIndex={-1} aria-label="Elegir el Excel" onChange={choose} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>¿Qué hago con este Excel?</DialogTitle>
            <DialogDescription>
              Tiene {businesses(chosen?.book.prospects.length ?? 0)}.{" "}
              {fresh ? `${fresh === 1 ? "Uno no está" : `${fresh} no están`} en tu lista: se ${fresh === 1 ? "agrega" : "agregan"}.` : "Todos están ya en tu lista: no hay ninguno que agregar."}
              {prioritized > 0 && ` A ${prioritized === 1 ? "1 que ya tienes" : `${prioritized} de los que ya tienes`} se le${prioritized === 1 ? "" : "s"} pone la prioridad del Excel, con su nota.`} Lo demás no cambia.
            </DialogDescription>
          </DialogHeader>
          {lost && (
            <p className="text-sm text-muted-foreground">
              También puedes reemplazar todo por este archivo.{" "}
              {losing?.length ? <strong className="font-medium text-destructive">Se perderían {losing.join(" y ")} que están en el sistema y no en el archivo.</strong> : "Tiene todo lo que hay en el sistema."}
            </p>
          )}
          <DialogFooter>
            {lost && (
              <SubmitButton
                type="button"
                variant={losing?.length ? "destructive" : "outline"}
                loading={save.isPending && doing === "replace"}
                disabled={save.isPending}
                onClick={() => run("replace", { file: chosen!.bytes }, "Excel guardado")}
              >
                Reemplazar todo
              </SubmitButton>
            )}
            <SubmitButton
              type="button"
              loading={save.isPending && doing === "add"}
              disabled={save.isPending || !(fresh || prioritized)}
              onClick={() => run("add", { change: (book) => newFrom(book, chosen!.book).ops, wait: true }, fresh ? `${businesses(fresh)} más en tu lista` : "Prioridades puestas")}
            >
              {fresh || !prioritized ? `Agregar ${fresh === 1 ? "el nuevo" : `los ${fresh} nuevos`}` : "Poner las prioridades"}
            </SubmitButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
  return { pick: () => input.current?.click(), saving: save.isPending, element };
}
