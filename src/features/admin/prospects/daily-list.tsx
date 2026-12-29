import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, MessageCircle } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { queryKeys } from "@/hooks/queries/query-keys";
import { data } from "@/lib/data";
import { capitalize, plural } from "@/lib/format";
import { dailyList, type DailyList } from "@/lib/prospects";
import type { ISODate, ProspectDaily } from "@/types";
import { CopyPhone } from "./copy-phone";
import { MessageComposer } from "./message-composer";
import { activePriority, contactDraft, editProspect, nextFor, type Prospect, type ProspectsBook, wroteTo } from "./prospects";
import { readSkipped, saveSkipped, skipMark } from "./skipped-today";
import { useSaveProspects } from "./use-prospects";

interface DailyProspectsProps {
  book: ProspectsBook;
  daily: ProspectDaily;
  today: ISODate;
  /** El nombre de quien escribe, para el mensaje. */
  sender: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const describe = ({ followUps, fresh }: DailyList) =>
  [followUps && plural(followUps, "seguimiento", "seguimientos"), fresh && plural(fresh, "nuevo", "nuevos")].filter(Boolean).join(" y ");

/** La lista de hoy (spec 079): cuántos faltan y, al abrirla, uno a la vez con su mensaje. El sistema nunca escribe solo. */
export function DailyProspects({ book, daily, today, sender, open, onOpenChange }: DailyProspectsProps) {
  const optOuts = useQuery({ queryKey: queryKeys.admin.prospectOptOuts, queryFn: () => data.admin.listProspectOptOuts() });
  const [skipped, setSkipped] = useState(() => ({ today, marks: readSkipped(today) }));
  // Con la página abierta desde ayer, los saltados de ayer ya no cuentan.
  const marks = skipped.today === today ? skipped.marks : [];

  // Sin saber quién pidió BAJA no se propone a nadie.
  if (!optOuts.data) {
    if (!optOuts.isError) return null;
    return (
      <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border bg-muted/50 px-4 py-3 text-sm">
        <p>No se pudo preparar la lista de hoy.</p>
        <Button variant="outline" size="sm" onClick={() => optOuts.refetch()}>
          Reintentar
        </Button>
      </div>
    );
  }

  const list = dailyList(book, daily, today, { optOuts: optOuts.data, skipped: (prospect) => marks.includes(skipMark(prospect)) });
  const skip = (prospect: Prospect) => {
    const next = [...marks, skipMark(prospect)];
    setSkipped({ today, marks: next });
    saveSkipped(today, next);
  };
  const total = list.written + list.pending.length;
  const done = list.pending.length === 0;

  return (
    <>
      <section aria-label="Lista de hoy" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border bg-card px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <h2 className="font-semibold">Lista de hoy</h2>
          <p className="text-sm text-muted-foreground">
            {done ? (list.written ? `Listo: les escribiste a ${plural(list.written, "negocio", "negocios")}.` : "Hoy no te toca escribirle a nadie.") : `Por escribir: ${describe(list)}.`}
          </p>
        </div>
        {!done && (
          <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
            <span className="text-sm text-muted-foreground tabular-nums">
              {list.written} de {total}
            </span>
            <Button onClick={() => onOpenChange(true)}>
              <MessageCircle /> {list.written ? "Seguir" : "Empezar"}
            </Button>
          </div>
        )}
      </section>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="max-h-[90dvh] gap-0 overflow-y-auto p-0 sm:max-w-lg"
          overlayClassName="bg-black/30 supports-backdrop-filter:backdrop-blur-sm dark:bg-black/60"
          // Sin esto, al abrir queda marcado el teléfono.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
          }}
          // Tocar el aviso de abajo («Reintentar») no cierra la lista.
          onInteractOutside={(event) => {
            if (event.target instanceof Element && event.target.closest("[data-sonner-toaster]")) event.preventDefault();
          }}
        >
          <div className="space-y-2 px-5 pt-5 pr-12 pb-4">
            <DialogTitle>Lista de hoy</DialogTitle>
            <DialogDescription className="tabular-nums">
              {total ? `${list.written} de ${total}` : "Hoy no te toca escribirle a nadie."}
            </DialogDescription>
            {total > 0 && <Progress value={(list.written / total) * 100} aria-label="Avance de la lista de hoy" />}
          </div>
          {done ? (
            <div className="flex flex-col items-center gap-3 border-t px-5 py-10 text-center">
              <CheckCircle2 className="size-8 text-primary" aria-hidden />
              <p className="text-sm text-muted-foreground">{list.written ? "Terminaste por hoy. Mañana sale otra lista." : "Si agregas negocios nuevos, aparecen aquí."}</p>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cerrar
              </Button>
            </div>
          ) : (
            <Turn key={list.pending[0].name} prospect={list.pending[0]} book={book} today={today} sender={sender} onSkip={skip} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** A quién le toca: su mensaje, y dejarlo para otro día o cerrarlo. */
function Turn({ prospect, book, today, sender, onSkip }: { prospect: Prospect; book: ProspectsBook; today: ISODate; sender: string; onSkip: (prospect: Prospect) => void }) {
  const { options } = book;
  const save = useSaveProspects();
  const [edited, setEdited] = useState<string | null>(null);
  const draft = contactDraft(book, prospect, sender, today);
  // El que cierra sin ser una venta («No le interesa»), se llame como se llame.
  const lost = options.statuses.find((status) => status.closed && !status.highlighted);

  const close = (status: string) => {
    const { priority, notes, nextStep, nextDate } = prospect;
    save.mutate({ change: (current) => editProspect(current, prospect.name, { status, priority, notes, ...nextFor(options, status, { nextStep, nextDate }, today) }, today) });
  };

  return (
    <>
      <div className="space-y-4 border-t px-5 py-4">
        <div className="space-y-1">
          <h3 className="text-lg leading-tight font-semibold break-words">{prospect.name}</h3>
          <p className="text-sm text-muted-foreground">{[prospect.type, prospect.zone, prospect.status, activePriority(prospect, options) && `Prioridad ${activePriority(prospect, options)!.toLowerCase()}`].filter(Boolean).join(" · ")}</p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <CopyPhone prospect={prospect} />
            {/^https?:\/\//i.test(prospect.website) && (
              <a href={prospect.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline">
                <ExternalLink className="size-4" aria-hidden /> Su página
              </a>
            )}
          </p>
          {prospect.notes && <p className="text-sm break-words">{capitalize(prospect.notes)}</p>}
        </div>
        <MessageComposer
          prospect={prospect}
          draft={draft}
          edited={edited}
          onEdit={setEdited}
          onSent={(message) => save.mutate({ change: (current) => wroteTo(current, prospect.name, message, today) })}
        />
      </div>
      <div className="flex flex-wrap gap-2 border-t px-5 py-4">
        <Button variant="outline" disabled={save.isPending} onClick={() => onSkip(prospect)}>
          Saltar hoy
        </Button>
        {lost && (
          <Button variant="ghost" disabled={save.isPending} onClick={() => close(lost.name)}>
            {lost.name}
          </Button>
        )}
      </div>
    </>
  );
}
